
import React, { useState, useCallback, useRef, useMemo, useEffect } from 'react';
import { Stage, Layer, Circle, Line, Text, Group, Arc, Rect } from 'react-konva';
import { 
  Tool, GeoPoint, GeoSegment, GeoCircle, GeoPolygon, GeoAngle, HistoryState, GeoLine, GeoDistance 
} from './types';
import { 
  generateId, getLabel, getDistance, rotatePoint, 
  getProjectedPoint, getPointProjectionOnLinearObject, getPointProjectionOnCircle,
  computeGeometryIntersections, GeomShape
} from './utils/math';
import Toolbar from './components/Toolbar';

const UNIT_SCALE = 50;
const MAX_LABEL_OFFSET = 70; 

const COLORS = [
  { name: 'Azul', value: '#2563eb' },
  { name: 'Rojo', value: '#ef4444' },
  { name: 'Verde', value: '#22c55e' },
  { name: 'Naranja', value: '#f97316' },
  { name: 'Púrpura', value: '#a855f7' },
  { name: 'Negro', value: '#1e293b' },
];

const App: React.FC = () => {
  const [tool, setTool] = useState<Tool>('POINT');
  const [points, setPoints] = useState<GeoPoint[]>([]);
  const [segments, setSegments] = useState<GeoSegment[]>([]);
  const [lines, setLines] = useState<GeoLine[]>([]);
  const [circles, setCircles] = useState<GeoCircle[]>([]);
  const [polygons, setPolygons] = useState<GeoPolygon[]>([]);
  const [angles, setAngles] = useState<GeoAngle[]>([]);
  const [distances, setDistances] = useState<GeoDistance[]>([]);
  
  const [stageScale, setStageScale] = useState(1);
  const [stagePos, setStagePos] = useState({ x: 0, y: 0 });
  const [stageSize, setStageSize] = useState({ width: window.innerWidth, height: window.innerHeight });
  const [isToolbarFolded, setIsToolbarFolded] = useState(false);
  const [isProjectionMode, setIsProjectionMode] = useState(false);
  
  const [history, setHistory] = useState<HistoryState[]>([]);
  const [selection, setSelection] = useState<string[]>([]); 
  const [objectSelection, setObjectSelection] = useState<string[]>([]); 
  const [activeStyleId, setActiveStyleId] = useState<string | null>(null);
  const [hoveredObj, setHoveredObj] = useState<{
    id: string;
    title: string;
    subtitle: string;
    description: string;
    color: string;
    x: number;
    y: number;
  } | null>(null);

  const [modalType, setModalType] = useState<'NONE' | 'LENGTH' | 'ANGLE' | 'RADIUS' | 'ROTATE_GROUP'>('NONE');
  const [measureValue, setMeasureValue] = useState('45');
  const [angleDirection, setAngleDirection] = useState<'CCW' | 'CW'>('CCW');
  const [pendingPointId, setPendingPointId] = useState<string | null>(null);

  type GroupSelection = {
    points: string[];
    segments: string[];
    lines: string[];
    circles: string[];
    polygons: string[];
    angles: string[];
    distances: string[];
  };

  type ClipboardPayload = {
    points: (GeoPoint & { rx: number; ry: number })[];
    segments: GeoSegment[];
    lines: GeoLine[];
    circles: GeoCircle[];
    polygons: GeoPolygon[];
    angles: GeoAngle[];
    distances: GeoDistance[];
    pasteCount: number;
  };

  const EMPTY_GROUP_SELECTION: GroupSelection = {
    points: [],
    segments: [],
    lines: [],
    circles: [],
    polygons: [],
    angles: [],
    distances: [],
  };

  const [selectedGroup, setSelectedGroup] = useState<GroupSelection>(EMPTY_GROUP_SELECTION);
  const [clipboard, setClipboard] = useState<ClipboardPayload | null>(null);
  const [copyFeedback, setCopyFeedback] = useState(false);
  const [marquee, setMarquee] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const [activeRotateAngle, setActiveRotateAngle] = useState<number | null>(null);
  const [isInteractingWithObject, setIsInteractingWithObject] = useState(false);

  const stageRef = useRef<any>(null);
  const isPanning = useRef(false);
  const measureInputRef = useRef<HTMLInputElement>(null);
  const prevToolbarFoldedRef = useRef(false);
  const wasNativeFullscreenRef = useRef(false);
  const marqueeRef = useRef<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const groupDragRef = useRef<{
    startPos: { x: number; y: number };
    snapshotPoints: Record<string, { x: number; y: number }>;
    selectedPointSet: Set<string>;
    selectedAllIdSet: Set<string>;
    savedHistory: boolean;
  } | null>(null);
  const groupRotateRef = useRef<{
    pivot: { x: number; y: number };
    startAngleDeg: number;
    snapshotPoints: Record<string, { x: number; y: number }>;
    selectedPointSet: Set<string>;
    selectedAllIdSet: Set<string>;
    savedHistory: boolean;
  } | null>(null);
  const copyFeedbackTimerRef = useRef<number | null>(null);

  const objScale = isProjectionMode ? 1.65 : 1;
  const toolbarWidth = isToolbarFolded ? 0 : (isProjectionMode ? 140 : 96);

  const getFullscreenElement = () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      msFullscreenElement?: Element | null;
    };
    return doc.fullscreenElement || doc.webkitFullscreenElement || doc.msFullscreenElement || null;
  };

  useEffect(() => {
    const updateSize = () => {
      setStageSize({ width: window.innerWidth, height: window.innerHeight });
    };

    const handleFullscreenChange = () => {
      const fsEl = getFullscreenElement();
      if (!fsEl && wasNativeFullscreenRef.current) {
        wasNativeFullscreenRef.current = false;
        setIsProjectionMode(false);
        setIsToolbarFolded(prevToolbarFoldedRef.current);
      } else if (fsEl) {
        wasNativeFullscreenRef.current = true;
      }
      updateSize();
      window.setTimeout(updateSize, 150);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const hasSel =
        selectedGroup.points.length > 0 ||
        selectedGroup.segments.length > 0 ||
        selectedGroup.lines.length > 0 ||
        selectedGroup.circles.length > 0 ||
        selectedGroup.polygons.length > 0 ||
        selectedGroup.angles.length > 0 ||
        selectedGroup.distances.length > 0;
      if (e.key === 'Escape' && isProjectionMode && modalType === 'NONE' && !hasSel && !getFullscreenElement()) {
        setIsProjectionMode(false);
        setIsToolbarFolded(prevToolbarFoldedRef.current);
      }
    };

    window.addEventListener('resize', updateSize);
    window.addEventListener('orientationchange', updateSize);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('resize', updateSize);
      window.removeEventListener('orientationchange', updateSize);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isProjectionMode, modalType, selectedGroup]);

  const toggleProjection = useCallback(async () => {
    const doc = document as Document & {
      webkitExitFullscreen?: () => Promise<void> | void;
      msExitFullscreen?: () => Promise<void> | void;
    };
    const rootEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
      msRequestFullscreen?: () => Promise<void> | void;
    };

    const enterSizeUpdate = () => {
      setStageSize({ width: window.innerWidth, height: window.innerHeight });
    };

    if (!isProjectionMode) {
      prevToolbarFoldedRef.current = isToolbarFolded;
      setIsProjectionMode(true);
      setIsToolbarFolded(true);

      try {
        if (!getFullscreenElement()) {
          if (rootEl.requestFullscreen) {
            await rootEl.requestFullscreen();
            wasNativeFullscreenRef.current = true;
          } else if (rootEl.webkitRequestFullscreen) {
            await rootEl.webkitRequestFullscreen();
            wasNativeFullscreenRef.current = true;
          } else if (rootEl.msRequestFullscreen) {
            await rootEl.msRequestFullscreen();
            wasNativeFullscreenRef.current = true;
          }
        }
      } catch {
        // Fallback: keep in-app projection mode active even if fullscreen API is restricted
        wasNativeFullscreenRef.current = false;
      }
      enterSizeUpdate();
      window.setTimeout(enterSizeUpdate, 150);
    } else {
      setIsProjectionMode(false);
      setIsToolbarFolded(prevToolbarFoldedRef.current);
      wasNativeFullscreenRef.current = false;

      try {
        if (getFullscreenElement()) {
          if (doc.exitFullscreen) {
            await doc.exitFullscreen();
          } else if (doc.webkitExitFullscreen) {
            await doc.webkitExitFullscreen();
          } else if (doc.msExitFullscreen) {
            await doc.msExitFullscreen();
          }
        }
      } catch {
        // Ignore exit errors
      }
      enterSizeUpdate();
      window.setTimeout(enterSizeUpdate, 150);
    }
  }, [isProjectionMode, isToolbarFolded]);

  useEffect(() => {
    if (modalType !== 'NONE' && measureInputRef.current) {
      measureInputRef.current.focus();
      measureInputRef.current.select();
    }
  }, [modalType]);

  const saveToHistory = useCallback((currentPoints = points, currentSegments = segments, currentLines = lines, currentCircles = circles, currentPolygons = polygons, currentAngles = angles, currentDistances = distances) => {
    setHistory(prev => [...prev, { 
      points: currentPoints, 
      segments: currentSegments, 
      lines: currentLines, 
      circles: currentCircles, 
      polygons: currentPolygons, 
      angles: currentAngles,
      distances: currentDistances
    }].slice(-30));
  }, [points, segments, lines, circles, polygons, angles, distances]);

  const clearGroupSelection = useCallback(() => {
    setSelectedGroup({
      points: [],
      segments: [],
      lines: [],
      circles: [],
      polygons: [],
      angles: [],
      distances: [],
    });
    marqueeRef.current = null;
    setMarquee(null);
    groupDragRef.current = null;
    groupRotateRef.current = null;
    setActiveRotateAngle(null);
  }, []);

  const undo = () => {
    if (history.length === 0) return;
    const last = history[history.length - 1];
    setPoints(last.points); setSegments(last.segments); setLines(last.lines);
    setCircles(last.circles); setPolygons(last.polygons); setAngles(last.angles);
    setDistances(last.distances);
    setHistory(prev => prev.slice(0, -1));
    setActiveStyleId(null);
    setHoveredObj(null);
    clearGroupSelection();
  };

  const clearAll = () => {
    saveToHistory();
    setPoints([]); setSegments([]); setLines([]); setCircles([]); setPolygons([]); setAngles([]); setDistances([]); setSelection([]); setObjectSelection([]);
    setStageScale(1); setStagePos({ x: 0, y: 0 }); setActiveStyleId(null); setHoveredObj(null);
    clearGroupSelection();
  };

  const toggleVisibility = (id: string) => {
    saveToHistory();
    setPoints(prev => prev.map(p => p.id === id ? { ...p, hidden: !p.hidden } : p));
    setSegments(prev => prev.map(s => s.id === id ? { ...s, hidden: !s.hidden } : s));
    setLines(prev => prev.map(l => l.id === id ? { ...l, hidden: !l.hidden } : l));
    setCircles(prev => prev.map(c => c.id === id ? { ...c, hidden: !c.hidden } : c));
    setPolygons(prev => prev.map(p => p.id === id ? { ...p, hidden: !p.hidden } : p));
    setAngles(prev => prev.map(a => a.id === id ? { ...a, hidden: !a.hidden } : a));
    setDistances(prev => prev.map(d => d.id === id ? { ...d, hidden: !d.hidden } : d));
  };

  const updateColor = (color: string) => {
    if (!activeStyleId) return;
    saveToHistory();
    setPoints(prev => prev.map(p => p.id === activeStyleId ? { ...p, color } : p));
    setSegments(prev => prev.map(s => s.id === activeStyleId ? { ...s, color } : s));
    setLines(prev => prev.map(l => l.id === activeStyleId ? { ...l, color } : l));
    setCircles(prev => prev.map(c => c.id === activeStyleId ? { ...c, color } : c));
    setPolygons(prev => prev.map(p => p.id === activeStyleId ? { ...p, color } : p));
    setAngles(prev => prev.map(a => a.id === activeStyleId ? { ...a, color } : a));
    setDistances(prev => prev.map(d => d.id === activeStyleId ? { ...d, color } : d));
  };

  const resolvePointCoords = useCallback((p: GeoPoint, pts: GeoPoint[], segs: GeoSegment[], lns: GeoLine[], circs: GeoCircle[]): {x: number, y: number} | null => {
    if (p.rotateCenterId && p.rotateSourceId && p.rotateAngle !== undefined) {
      const center = pts.find(pt => pt.id === p.rotateCenterId);
      const source = pts.find(pt => pt.id === p.rotateSourceId);
      if (center && source) {
        const resCenter = resolvePointCoords(center, pts, segs, lns, circs);
        const resSource = resolvePointCoords(source, pts, segs, lns, circs);
        if (resCenter && resSource) {
          const rotatedRef = rotatePoint(resCenter, resSource, p.rotateAngle);
          const dx = p.x - resCenter.x;
          const dy = p.y - resCenter.y;
          let d = Math.sqrt(dx * dx + dy * dy);
          const baseDist = getDistance(resCenter, resSource);
          if (d < 1) d = baseDist; 
          const scale = d / baseDist;
          return {
            x: resCenter.x + (rotatedRef.x - resCenter.x) * scale,
            y: resCenter.y + (rotatedRef.y - resCenter.y) * scale
          };
        }
      }
    }

    if (p.fixedRefPointId && p.fixedDistance !== undefined) {
      const refP = pts.find(pt => pt.id === p.fixedRefPointId);
      if (refP) {
        const refCoords = resolvePointCoords(refP, pts, segs, lns, circs);
        if (refCoords) {
          const dx = p.x - refCoords.x;
          const dy = p.y - refCoords.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const targetDistPx = p.fixedDistance * UNIT_SCALE;
          if (dist === 0) return { x: refCoords.x + targetDistPx, y: refCoords.y };
          return {
            x: refCoords.x + (dx / dist) * targetDistPx,
            y: refCoords.y + (dy / dist) * targetDistPx
          };
        }
      }
    }

    if (p.pointType === 'MIDPOINT') {
      if (p.parentId1 && p.parentId2) {
        const p1 = pts.find(pt => pt.id === p.parentId1);
        const p2 = pts.find(pt => pt.id === p.parentId2);
        if (p1 && p2) {
          const r1 = resolvePointCoords(p1, pts, segs, lns, circs);
          const r2 = resolvePointCoords(p2, pts, segs, lns, circs);
          if (r1 && r2) return { x: (r1.x + r2.x) / 2, y: (r1.y + r2.y) / 2 };
        }
      } else if (p.parentId1) {
        const seg = segs.find(s => s.id === p.parentId1);
        if (seg) {
          const coords = getLinearObjectCoords(seg.id, pts, segs, lns, circs);
          if (coords) return { x: (coords[0].x + coords[1].x) / 2, y: (coords[0].y + coords[1].y) / 2 };
        }
        const poly = polygons.find(pol => pol.id === p.parentId1);
        if (poly) {
          const polyPts = poly.pointIds.map(id => pts.find(pt => pt.id === id)).filter(pt => !!pt);
          const resolved = polyPts.map(pt => resolvePointCoords(pt!, pts, segs, lns, circs)).filter(r => !!r);
          if (resolved.length > 0) {
             const sum = resolved.reduce((acc, curr) => ({ x: acc.x + curr!.x, y: acc.y + curr!.y }), { x: 0, y: 0 });
             return { x: sum.x / resolved.length, y: sum.y / resolved.length };
          }
        }
        const circ = circs.find(c => c.id === p.parentId1);
        if (circ) {
          const center = pts.find(pt => pt.id === circ.centerId);
          if (center) return resolvePointCoords(center, pts, segs, lns, circs);
        }
      }
    }

    if (!p.parentId1) return { x: p.x, y: p.y };

    const getObjectGeometry = (id: string): any => {
      const linCoords = getLinearObjectCoords(id, pts, segs, lns, circs);
      if (linCoords) {
        const seg = segs.find(x => x.id === id);
        const line = lns.find(x => x.id === id);
        let type: 'line' | 'segment' | 'ray' = 'line';
        if (seg) type = 'segment';
        else if (line?.type === 'RAY') type = 'ray';
        return { type, p1: linCoords[0], p2: linCoords[1] };
      }
      const c = circs.find(x => x.id === id);
      if (c) {
        const center = pts.find(pt => pt.id === c.centerId);
        if (!center) return null;
        const resCenter = resolvePointCoords(center, pts, segs, lns, circs);
        if (!resCenter) return null;
        let radiusPx = 0;
        if (c.radius !== undefined) radiusPx = c.radius * UNIT_SCALE;
        else if (c.edgeId) {
          const edge = pts.find(pt => pt.id === c.edgeId);
          if (edge) {
            const resEdge = resolvePointCoords(edge, pts, segs, lns, circs);
            if (resEdge) radiusPx = getDistance(resCenter, resEdge);
          }
        }
        return { type: 'circle', center: resCenter, radius: radiusPx };
      }
      const poly = polygons.find(pol => pol.id === id);
      if (poly && poly.pointIds.length >= 2) {
        const verts: { x: number; y: number }[] = [];
        for (const vid of poly.pointIds) {
          if (vid === p.id) continue;
          const vPt = pts.find(pt => pt.id === vid);
          if (!vPt) continue;
          const r = resolvePointCoords(vPt, pts, segs, lns, circs);
          if (r) verts.push(r);
        }
        if (verts.length >= 2) {
          return { type: 'polygon', verts };
        }
      }
      return null;
    };

    if (p.parentId1 && !p.parentId2) {
      const g = getObjectGeometry(p.parentId1);
      if (g) {
        if (g.type === 'circle') return getPointProjectionOnCircle(p, g.center, g.radius);
        if (g.type === 'polygon') {
          let bestPt: { x: number; y: number } | null = null;
          let bestDist = Infinity;
          for (let i = 0; i < g.verts.length; i++) {
            const v1 = g.verts[i];
            const v2 = g.verts[(i + 1) % g.verts.length];
            const proj = getPointProjectionOnLinearObject(p, v1, v2, 'segment');
            const d = getDistance(p, proj);
            if (d < bestDist) {
              bestDist = d;
              bestPt = proj;
            }
          }
          return bestPt;
        }
        return getPointProjectionOnLinearObject(p, g.p1, g.p2, g.type);
      }
      return null;
    }

    const g1 = getObjectGeometry(p.parentId1) as GeomShape | null;
    const g2 = getObjectGeometry(p.parentId2!) as GeomShape | null;
    if (g1 && g2) {
      const inters = computeGeometryIntersections(g1, g2);
      return inters[p.parentIndex || 0] || null;
    }
    return null;
  }, [polygons]);

  const getLinearObjectCoords = useCallback((objId: string, pts: GeoPoint[], segs: GeoSegment[], lns: GeoLine[], circs: GeoCircle[]): [{x: number, y: number}, {x: number, y: number}] | null => {
    const s = segs.find(x => x.id === objId);
    if (s) {
      const p1 = pts.find(pt => pt.id === s.p1Id);
      const p2 = pts.find(pt => pt.id === s.p2Id);
      if (!p1 || !p2) return null;
      const r1 = resolvePointCoords(p1, pts, segs, lns, circs);
      const r2 = resolvePointCoords(p2, pts, segs, lns, circs);
      return (r1 && r2) ? [r1, r2] : null;
    }
    const l = lns.find(x => x.id === objId);
    if (l) return resolveLineCoordsInternal(l, pts, segs, lns, circs);
    return null;
  }, [resolvePointCoords]);

  const resolveLineCoordsInternal = useCallback((l: GeoLine, pts: GeoPoint[], segs: GeoSegment[], lns: GeoLine[], circs: GeoCircle[]): [{x: number, y: number}, {x: number, y: number}] | null => {
    const p1 = pts.find(p => p.id === l.p1Id);
    if (!p1) return null;
    const p1Resolved = resolvePointCoords(p1, pts, segs, lns, circs);
    if (!p1Resolved) return null;
    if (l.type === 'INFINITE' || l.type === 'RAY') {
      const p2 = pts.find(p => p.id === l.p2Id!);
      if (!p2) return null;
      const p2Res = resolvePointCoords(p2, pts, segs, lns, circs);
      return p2Res ? [p1Resolved, p2Res] : null;
    }
    if (l.type === 'PARALLEL' || l.type === 'PERPENDICULAR') {
      const refCoords = getLinearObjectCoords(l.refId!, pts, segs, lns, circs);
      if (!refCoords) return null;
      return [p1Resolved, getProjectedPoint(p1Resolved, refCoords[0], refCoords[1], l.type === 'PERPENDICULAR')];
    }
    return null;
  }, [resolvePointCoords, getLinearObjectCoords]);

  const resolvedPoints = useMemo(() => {
    return points
      .map(p => {
        const coords = resolvePointCoords(p, points, segments, lines, circles);
        return coords ? { ...p, ...coords, isValid: true } : { ...p, isValid: false };
      })
      .filter(p => p.isValid);
  }, [points, segments, lines, circles, polygons, resolvePointCoords]);

  const hasGroupSelection =
    selectedGroup.points.length > 0 ||
    selectedGroup.segments.length > 0 ||
    selectedGroup.lines.length > 0 ||
    selectedGroup.circles.length > 0 ||
    selectedGroup.polygons.length > 0 ||
    selectedGroup.angles.length > 0 ||
    selectedGroup.distances.length > 0;

  const buildClosureFromPoints = useCallback((pointIds: string[], extraObj?: Partial<GroupSelection>): GroupSelection => {
    const ptSet = new Set(pointIds);
    const segIds = new Set(extraObj?.segments || []);
    const lineIds = new Set(extraObj?.lines || []);
    const circIds = new Set(extraObj?.circles || []);
    const polyIds = new Set(extraObj?.polygons || []);
    const angIds = new Set(extraObj?.angles || []);
    const distIds = new Set(extraObj?.distances || []);

    segments.forEach(s => {
      if (!s.hidden && ptSet.has(s.p1Id) && ptSet.has(s.p2Id)) segIds.add(s.id);
    });
    polygons.forEach(p => {
      if (!p.hidden && p.pointIds.length >= 3 && p.pointIds.every(id => ptSet.has(id))) polyIds.add(p.id);
    });
    circles.forEach(c => {
      if (!c.hidden && ptSet.has(c.centerId) && (c.radius !== undefined || (c.edgeId && ptSet.has(c.edgeId)))) {
        circIds.add(c.id);
      }
    });
    angles.forEach(a => {
      if (!a.hidden && ptSet.has(a.p1Id) && ptSet.has(a.vertexId) && ptSet.has(a.p2Id)) angIds.add(a.id);
    });
    distances.forEach(d => {
      if (!d.hidden && ptSet.has(d.p1Id) && ptSet.has(d.p2Id)) distIds.add(d.id);
    });
    lines.forEach(l => {
      if (l.hidden) return;
      if ((l.type === 'INFINITE' || l.type === 'RAY') && ptSet.has(l.p1Id) && l.p2Id && ptSet.has(l.p2Id)) {
        lineIds.add(l.id);
      }
    });
    // Second pass for parallel/perpendicular lines referencing selected linear objects
    let added = true;
    while (added) {
      added = false;
      lines.forEach(l => {
        if (l.hidden || lineIds.has(l.id)) return;
        if ((l.type === 'PARALLEL' || l.type === 'PERPENDICULAR') && ptSet.has(l.p1Id) && l.refId && (segIds.has(l.refId) || lineIds.has(l.refId))) {
          lineIds.add(l.id);
          added = true;
        }
      });
    }

    return {
      points: Array.from(ptSet),
      segments: Array.from(segIds),
      lines: Array.from(lineIds),
      circles: Array.from(circIds),
      polygons: Array.from(polyIds),
      angles: Array.from(angIds),
      distances: Array.from(distIds),
    };
  }, [segments, polygons, circles, angles, distances, lines]);

  const selectionBounds = useMemo(() => {
    if (!hasGroupSelection) return null;
    const ptSet = new Set(selectedGroup.points);
    const pts = resolvedPoints.filter(p => ptSet.has(p.id) && !p.hidden);
    if (pts.length === 0) return null;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let sumX = 0;
    let sumY = 0;

    pts.forEach(p => {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
      sumX += p.x;
      sumY += p.y;
    });

    // Include selected circle extents in the visual bounding box
    const circSet = new Set(selectedGroup.circles);
    circles.forEach(c => {
      if (!circSet.has(c.id)) return;
      const ctr = resolvedPoints.find(p => p.id === c.centerId);
      if (!ctr) return;
      let r = c.radius ? c.radius * UNIT_SCALE : 0;
      if (!r && c.edgeId) {
        const edg = resolvedPoints.find(p => p.id === c.edgeId);
        if (edg) r = getDistance(ctr, edg);
      }
      if (r > 0) {
        minX = Math.min(minX, ctr.x - r);
        maxX = Math.max(maxX, ctr.x + r);
        minY = Math.min(minY, ctr.y - r);
        maxY = Math.max(maxY, ctr.y + r);
      }
    });

    const pad = (22 * objScale) / stageScale;
    return {
      minX: minX - pad,
      minY: minY - pad,
      maxX: maxX + pad,
      maxY: maxY + pad,
      pivot: { x: sumX / pts.length, y: sumY / pts.length },
      pointCount: pts.length,
    };
  }, [hasGroupSelection, selectedGroup, resolvedPoints, circles, objScale, stageScale]);

  const buildSnapshotForSelected = useCallback(() => {
    const selectedPointSet = new Set(selectedGroup.points);
    const selectedAllIdSet = new Set([
      ...selectedGroup.points,
      ...selectedGroup.segments,
      ...selectedGroup.lines,
      ...selectedGroup.circles,
      ...selectedGroup.polygons,
    ]);
    const snapshotPoints: Record<string, { x: number; y: number }> = {};
    resolvedPoints.forEach(p => {
      if (selectedPointSet.has(p.id)) {
        snapshotPoints[p.id] = { x: p.x, y: p.y };
      }
    });
    return { snapshotPoints, selectedPointSet, selectedAllIdSet };
  }, [selectedGroup, resolvedPoints]);

  const detachExternalDeps = (pt: GeoPoint, selectedPointSet: Set<string>, selectedAllIdSet: Set<string>): GeoPoint => {
    let updated: GeoPoint = { ...pt };
    if (updated.fixedRefPointId && !selectedPointSet.has(updated.fixedRefPointId)) {
      delete updated.fixedRefPointId;
      delete updated.fixedDistance;
    }
    if ((updated.rotateCenterId && !selectedPointSet.has(updated.rotateCenterId)) ||
        (updated.rotateSourceId && !selectedPointSet.has(updated.rotateSourceId))) {
      delete updated.rotateCenterId;
      delete updated.rotateSourceId;
      delete updated.rotateAngle;
    }
    if ((updated.parentId1 && !selectedAllIdSet.has(updated.parentId1)) ||
        (updated.parentId2 && !selectedAllIdSet.has(updated.parentId2))) {
      delete updated.parentId1;
      delete updated.parentId2;
      delete updated.parentIndex;
      delete updated.pointType;
    }
    return updated;
  };

  const applyGroupTransformFromSnapshot = useCallback((
    snapshotPoints: Record<string, { x: number; y: number }>,
    selectedPointSet: Set<string>,
    selectedAllIdSet: Set<string>,
    transform: (pt: { x: number; y: number }) => { x: number; y: number }
  ) => {
    setPoints(prev => prev.map(pt => {
      if (!selectedPointSet.has(pt.id)) return pt;
      const base = snapshotPoints[pt.id] || { x: pt.x, y: pt.y };
      const next = transform(base);
      const detached = detachExternalDeps(pt, selectedPointSet, selectedAllIdSet);
      return { ...detached, x: next.x, y: next.y };
    }));
  }, []);

  const rotateSelectionBy = useCallback((degrees: number) => {
    if (!selectionBounds || selectedGroup.points.length === 0) return;
    saveToHistory();
    const { snapshotPoints, selectedPointSet, selectedAllIdSet } = buildSnapshotForSelected();
    applyGroupTransformFromSnapshot(snapshotPoints, selectedPointSet, selectedAllIdSet, (base) =>
      rotatePoint(selectionBounds.pivot, base, degrees)
    );
  }, [selectionBounds, selectedGroup.points.length, saveToHistory, buildSnapshotForSelected, applyGroupTransformFromSnapshot]);

  const startDragForGroup = useCallback((group: GroupSelection, pos: { x: number; y: number }) => {
    const stage = stageRef.current;
    if (stage) {
      stage.stopDrag();
      stage.draggable(false);
    }
    setIsInteractingWithObject(true);
    const selectedPointSet = new Set(group.points);
    const selectedAllIdSet = new Set([
      ...group.points,
      ...group.segments,
      ...group.lines,
      ...group.circles,
      ...group.polygons,
    ]);
    const snapshotPoints: Record<string, { x: number; y: number }> = {};
    resolvedPoints.forEach(p => {
      if (selectedPointSet.has(p.id)) {
        snapshotPoints[p.id] = { x: p.x, y: p.y };
      }
    });
    groupDragRef.current = {
      startPos: pos,
      snapshotPoints,
      selectedPointSet,
      selectedAllIdSet,
      savedHistory: false,
    };
  }, [resolvedPoints]);

  const startGroupDrag = useCallback((pos: { x: number; y: number }) => {
    startDragForGroup(selectedGroup, pos);
  }, [selectedGroup, startDragForGroup]);

  const endPointerInteractions = useCallback(() => {
    if (groupRotateRef.current) {
      groupRotateRef.current = null;
      setActiveRotateAngle(null);
    }
    if (groupDragRef.current) {
      groupDragRef.current = null;
    }
    setIsInteractingWithObject(false);
    const stage = stageRef.current;
    if (stage) {
      stage.draggable(tool === 'MOVE' && selection.length === 0);
    }
  }, [tool, selection.length]);

  useEffect(() => {
    const handleWindowPointerUp = () => {
      if (groupRotateRef.current || groupDragRef.current) {
        endPointerInteractions();
      }
    };
    window.addEventListener('pointerup', handleWindowPointerUp);
    window.addEventListener('pointercancel', handleWindowPointerUp);
    return () => {
      window.removeEventListener('pointerup', handleWindowPointerUp);
      window.removeEventListener('pointercancel', handleWindowPointerUp);
    };
  }, [endPointerInteractions]);

  const startGroupRotate = useCallback((pos: { x: number; y: number }) => {
    if (!selectionBounds) return;
    const stage = stageRef.current;
    if (stage) {
      stage.stopDrag();
      stage.draggable(false);
    }
    setIsInteractingWithObject(true);
    const { snapshotPoints, selectedPointSet, selectedAllIdSet } = buildSnapshotForSelected();
    const startAngleDeg = Math.atan2(pos.y - selectionBounds.pivot.y, pos.x - selectionBounds.pivot.x) * (180 / Math.PI);
    groupRotateRef.current = {
      pivot: selectionBounds.pivot,
      startAngleDeg,
      snapshotPoints,
      selectedPointSet,
      selectedAllIdSet,
      savedHistory: false,
    };
    setActiveRotateAngle(0);
  }, [selectionBounds, buildSnapshotForSelected]);

  const buildClipboardFromSelection = useCallback((): ClipboardPayload | null => {
    if (!hasGroupSelection) return null;
    const ptSet = new Set(selectedGroup.points);
    const segSet = new Set(selectedGroup.segments);
    const lineSet = new Set(selectedGroup.lines);
    const circSet = new Set(selectedGroup.circles);
    const polySet = new Set(selectedGroup.polygons);
    const angSet = new Set(selectedGroup.angles);
    const distSet = new Set(selectedGroup.distances);

    const copiedPoints = points
      .filter(p => ptSet.has(p.id))
      .map(p => {
        const res = resolvedPoints.find(rp => rp.id === p.id);
        return { ...p, rx: res ? res.x : p.x, ry: res ? res.y : p.y };
      });

    if (copiedPoints.length === 0) return null;

    return {
      points: copiedPoints,
      segments: segments.filter(s => segSet.has(s.id)).map(s => ({ ...s })),
      lines: lines.filter(l => lineSet.has(l.id)).map(l => ({ ...l })),
      circles: circles.filter(c => circSet.has(c.id)).map(c => ({ ...c })),
      polygons: polygons.filter(p => polySet.has(p.id)).map(p => ({ ...p, pointIds: [...p.pointIds] })),
      angles: angles.filter(a => angSet.has(a.id)).map(a => ({ ...a })),
      distances: distances.filter(d => distSet.has(d.id)).map(d => ({ ...d })),
      pasteCount: 0,
    };
  }, [hasGroupSelection, selectedGroup, points, resolvedPoints, segments, lines, circles, polygons, angles, distances]);

  const copySelection = useCallback(() => {
    const payload = buildClipboardFromSelection();
    if (!payload) return;
    setClipboard(payload);
    setCopyFeedback(true);
    if (copyFeedbackTimerRef.current) window.clearTimeout(copyFeedbackTimerRef.current);
    copyFeedbackTimerRef.current = window.setTimeout(() => setCopyFeedback(false), 1300);
  }, [buildClipboardFromSelection]);

  const pasteFromPayload = useCallback((source: ClipboardPayload, isSameClipboard: boolean) => {
    const nextPasteIndex = source.pasteCount + 1;
    const offsetStep = 60 / stageScale;
    const offsetX = offsetStep * (nextPasteIndex === 1 ? 1.5 : nextPasteIndex);
    const offsetY = offsetStep * 0.45 * nextPasteIndex;

    const allIdMap: Record<string, string> = {};
    const pointIdMap: Record<string, string> = {};

    source.points.forEach(p => {
      const nid = generateId();
      pointIdMap[p.id] = nid;
      allIdMap[p.id] = nid;
    });
    source.segments.forEach(s => { allIdMap[s.id] = generateId(); });
    source.lines.forEach(l => { allIdMap[l.id] = generateId(); });
    source.circles.forEach(c => { allIdMap[c.id] = generateId(); });
    source.polygons.forEach(p => { allIdMap[p.id] = generateId(); });

    const usedLabels = new Set(points.map(p => p.label));
    const getUniqueLabel = () => {
      let i = 0;
      while (usedLabels.has(getLabel(i))) i++;
      const label = getLabel(i);
      usedLabels.add(label);
      return label;
    };

    const newPoints: GeoPoint[] = source.points.map(p => {
      const newPt: GeoPoint = {
        id: pointIdMap[p.id],
        x: p.rx + offsetX,
        y: p.ry + offsetY,
        label: getUniqueLabel(),
        color: p.color,
        hidden: p.hidden,
      };
      if (p.fixedRefPointId && pointIdMap[p.fixedRefPointId] && p.fixedDistance !== undefined) {
        newPt.fixedRefPointId = pointIdMap[p.fixedRefPointId];
        newPt.fixedDistance = p.fixedDistance;
      }
      if (p.rotateCenterId && p.rotateSourceId && pointIdMap[p.rotateCenterId] && pointIdMap[p.rotateSourceId] && p.rotateAngle !== undefined) {
        newPt.rotateCenterId = pointIdMap[p.rotateCenterId];
        newPt.rotateSourceId = pointIdMap[p.rotateSourceId];
        newPt.rotateAngle = p.rotateAngle;
      }
      const hasP1 = !p.parentId1 || !!allIdMap[p.parentId1];
      const hasP2 = !p.parentId2 || !!allIdMap[p.parentId2];
      if (p.parentId1 && hasP1 && hasP2) {
        newPt.parentId1 = allIdMap[p.parentId1];
        if (p.parentId2) newPt.parentId2 = allIdMap[p.parentId2];
        if (p.parentIndex !== undefined) newPt.parentIndex = p.parentIndex;
        if (p.pointType) newPt.pointType = p.pointType;
      }
      return newPt;
    });

    const newSegments: GeoSegment[] = source.segments
      .filter(s => pointIdMap[s.p1Id] && pointIdMap[s.p2Id])
      .map(s => ({
        ...s,
        id: allIdMap[s.id],
        p1Id: pointIdMap[s.p1Id],
        p2Id: pointIdMap[s.p2Id],
        labelOffset: s.labelOffset ? { ...s.labelOffset } : undefined,
      }));

    const newLines: GeoLine[] = source.lines
      .filter(l => {
        if (!pointIdMap[l.p1Id]) return false;
        if ((l.type === 'INFINITE' || l.type === 'RAY') && (!l.p2Id || !pointIdMap[l.p2Id])) return false;
        if ((l.type === 'PARALLEL' || l.type === 'PERPENDICULAR') && (!l.refId || !allIdMap[l.refId])) return false;
        return true;
      })
      .map(l => ({
        ...l,
        id: allIdMap[l.id],
        p1Id: pointIdMap[l.p1Id],
        p2Id: l.p2Id ? pointIdMap[l.p2Id] : undefined,
        refId: l.refId ? allIdMap[l.refId] : undefined,
      }));

    const newCircles: GeoCircle[] = source.circles
      .filter(c => pointIdMap[c.centerId] && (c.radius !== undefined || (c.edgeId && pointIdMap[c.edgeId])))
      .map(c => ({
        ...c,
        id: allIdMap[c.id],
        centerId: pointIdMap[c.centerId],
        edgeId: c.edgeId ? pointIdMap[c.edgeId] : undefined,
      }));

    const newPolygons: GeoPolygon[] = source.polygons
      .filter(p => p.pointIds.every(id => !!pointIdMap[id]))
      .map(p => ({
        ...p,
        id: allIdMap[p.id],
        pointIds: p.pointIds.map(id => pointIdMap[id]),
      }));

    const newAngles: GeoAngle[] = source.angles
      .filter(a => pointIdMap[a.p1Id] && pointIdMap[a.vertexId] && pointIdMap[a.p2Id])
      .map(a => ({
        ...a,
        id: generateId(),
        p1Id: pointIdMap[a.p1Id],
        vertexId: pointIdMap[a.vertexId],
        p2Id: pointIdMap[a.p2Id],
        labelOffset: a.labelOffset ? { ...a.labelOffset } : undefined,
      }));

    const newDistances: GeoDistance[] = source.distances
      .filter(d => pointIdMap[d.p1Id] && pointIdMap[d.p2Id])
      .map(d => ({
        ...d,
        id: generateId(),
        p1Id: pointIdMap[d.p1Id],
        p2Id: pointIdMap[d.p2Id],
        labelOffset: d.labelOffset ? { ...d.labelOffset } : undefined,
      }));

    saveToHistory();
    setPoints(prev => [...prev, ...newPoints]);
    setSegments(prev => [...prev, ...newSegments]);
    setLines(prev => [...prev, ...newLines]);
    setCircles(prev => [...prev, ...newCircles]);
    setPolygons(prev => [...prev, ...newPolygons]);
    setAngles(prev => [...prev, ...newAngles]);
    setDistances(prev => [...prev, ...newDistances]);

    setSelectedGroup({
      points: newPoints.map(p => p.id),
      segments: newSegments.map(s => s.id),
      lines: newLines.map(l => l.id),
      circles: newCircles.map(c => c.id),
      polygons: newPolygons.map(p => p.id),
      angles: newAngles.map(a => a.id),
      distances: newDistances.map(d => d.id),
    });
    setTool('SELECT');
    setActiveStyleId(null);
    if (isSameClipboard) {
      setClipboard(prev => prev ? { ...prev, pasteCount: nextPasteIndex } : null);
    }
  }, [points, stageScale, saveToHistory]);

  const pasteClipboard = useCallback(() => {
    if (!clipboard) return;
    pasteFromPayload(clipboard, true);
  }, [clipboard, pasteFromPayload]);

  const duplicateSelection = useCallback(() => {
    const payload = buildClipboardFromSelection();
    if (!payload) return;
    setClipboard(payload);
    pasteFromPayload(payload, false);
  }, [buildClipboardFromSelection, pasteFromPayload]);

  const deleteSelection = useCallback(() => {
    if (!hasGroupSelection) return;
    const ptSet = new Set(selectedGroup.points);
    const segSet = new Set(selectedGroup.segments);
    const lineSet = new Set(selectedGroup.lines);
    const circSet = new Set(selectedGroup.circles);
    const polySet = new Set(selectedGroup.polygons);
    const angSet = new Set(selectedGroup.angles);
    const distSet = new Set(selectedGroup.distances);

    saveToHistory();
    setPoints(prev => prev.filter(p => !ptSet.has(p.id)));
    setSegments(prev => prev.filter(s => !segSet.has(s.id) && !ptSet.has(s.p1Id) && !ptSet.has(s.p2Id)));
    setLines(prev => prev.filter(l => !lineSet.has(l.id) && !ptSet.has(l.p1Id) && (!l.p2Id || !ptSet.has(l.p2Id))));
    setCircles(prev => prev.filter(c => !circSet.has(c.id) && !ptSet.has(c.centerId) && (!c.edgeId || !ptSet.has(c.edgeId))));
    setPolygons(prev => prev.filter(p => !polySet.has(p.id) && !p.pointIds.some(id => ptSet.has(id))));
    setAngles(prev => prev.filter(a => !angSet.has(a.id) && !ptSet.has(a.p1Id) && !ptSet.has(a.vertexId) && !ptSet.has(a.p2Id)));
    setDistances(prev => prev.filter(d => !distSet.has(d.id) && !ptSet.has(d.p1Id) && !ptSet.has(d.p2Id)));
    clearGroupSelection();
  }, [hasGroupSelection, selectedGroup, saveToHistory, clearGroupSelection]);

  useEffect(() => {
    const handleSelectionShortcuts = (e: KeyboardEvent) => {
      if (modalType !== 'NONE') return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && hasGroupSelection) {
        e.preventDefault();
        copySelection();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v' && clipboard) {
        e.preventDefault();
        pasteClipboard();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && hasGroupSelection) {
        e.preventDefault();
        deleteSelection();
      } else if (e.key === 'Escape' && hasGroupSelection) {
        clearGroupSelection();
      }
    };
    window.addEventListener('keydown', handleSelectionShortcuts);
    return () => window.removeEventListener('keydown', handleSelectionShortcuts);
  }, [modalType, hasGroupSelection, clipboard, copySelection, pasteClipboard, deleteSelection, clearGroupSelection]);

  const handleInteraction = (stage: any, existingPointId?: string) => {
    setHoveredObj(null);
    if (tool === 'SELECT') {
      if (existingPointId) {
        const pos = stage.getRelativePointerPosition();
        if (selectedGroup.points.includes(existingPointId)) {
          if (pos) startGroupDrag(pos);
        } else {
          const singleGroup = buildClosureFromPoints([existingPointId]);
          setSelectedGroup(singleGroup);
          if (pos) startDragForGroup(singleGroup, pos);
        }
      }
      return;
    }
    if (tool === 'MOVE') {
      if (existingPointId) {
        stage.stopDrag();
        setActiveStyleId(existingPointId);
      } else {
        setActiveStyleId(null);
      }
      return;
    }
    if (isPanning.current) return;
    if (tool === 'DELETE' && existingPointId) {
      saveToHistory(); setPoints(prev => prev.filter(p => p.id !== existingPointId)); setHoveredObj(null); if (stageRef.current) stageRef.current.container().style.cursor = 'default'; return;
    }
    if (tool === 'VISIBILITY' && existingPointId) {
      toggleVisibility(existingPointId); return;
    }

    let targetPoint: GeoPoint;
    let currentPoints = points;
    if (existingPointId) {
      const found = points.find(p => p.id === existingPointId);
      if (!found) return;
      targetPoint = found;
    } else {
      const pos = stage.getRelativePointerPosition();
      if (!pos) return;
      const nearby = resolvedPoints.find(p => getDistance(p, pos) < 25 / stageScale);
      if (nearby) {
        targetPoint = points.find(p => p.id === nearby.id)!;
      } else {
        targetPoint = { ...pos, id: generateId(), label: getLabel(points.length) };
        currentPoints = [...points, targetPoint];
        if (tool === 'POINT') { saveToHistory(currentPoints); setPoints(currentPoints); return; }
      }
    }

    const newSelection = [...selection, targetPoint.id];
    switch (tool) {
      case 'MIDPOINT':
        if (newSelection.length === 2) {
          saveToHistory(currentPoints);
          setPoints(prev => [...prev, { 
             id: generateId(), 
             x: 0, y: 0, 
             label: getLabel(prev.length), 
             parentId1: newSelection[0], 
             parentId2: newSelection[1], 
             pointType: 'MIDPOINT' 
          }]);
          setSelection([]);
        } else { setPoints(currentPoints); setSelection(newSelection); }
        break;
      case 'SEGMENT':
      case 'LINE':
      case 'RAY':
      case 'CIRCLE_TWO_POINTS':
      case 'DISTANCE':
        if (newSelection.length === 2) {
          saveToHistory(currentPoints);
          if (tool === 'SEGMENT') setSegments(prev => [...prev, { id: generateId(), p1Id: newSelection[0], p2Id: newSelection[1] }]);
          else if (tool === 'LINE') setLines(prev => [...prev, { id: generateId(), p1Id: newSelection[0], p2Id: newSelection[1], type: 'INFINITE' }]);
          else if (tool === 'RAY') setLines(prev => [...prev, { id: generateId(), p1Id: newSelection[0], p2Id: newSelection[1], type: 'RAY' }]);
          else if (tool === 'DISTANCE') setDistances(prev => [...prev, { id: generateId(), p1Id: newSelection[0], p2Id: newSelection[1] }]);
          else setCircles(prev => [...prev, { id: generateId(), centerId: newSelection[0], edgeId: newSelection[1] }]);
          setPoints(currentPoints); setSelection([]);
        } else { setPoints(currentPoints); setSelection(newSelection); }
        break;
      case 'PARALLEL':
      case 'PERPENDICULAR':
        if (objectSelection.length === 1) {
          saveToHistory(currentPoints);
          setLines(prev => [...prev, { id: generateId(), p1Id: targetPoint.id, refId: objectSelection[0], type: tool === 'PARALLEL' ? 'PARALLEL' : 'PERPENDICULAR' }]);
          setPoints(currentPoints); setSelection([]); setObjectSelection([]);
        } else { setPoints(currentPoints); setSelection(newSelection); }
        break;
      case 'ANGLE':
        if (newSelection.length === 3) {
          saveToHistory(currentPoints);
          setAngles(prev => [...prev, { id: generateId(), p1Id: newSelection[0], vertexId: newSelection[1], p2Id: newSelection[2], degrees: 0, isFixed: false }]);
          setPoints(currentPoints); setSelection([]);
        } else { setPoints(currentPoints); setSelection(newSelection); }
        break;
      case 'ANGLE_FIXED':
        setPoints(currentPoints);
        setSelection(newSelection);
        if (newSelection.length === 2) {
          setModalType('ANGLE');
          setMeasureValue('45');
        }
        break;
      case 'POLYGON':
        if (selection.length > 2 && selection[0] === targetPoint.id) {
          saveToHistory(currentPoints);
          setPolygons(prev => [...prev, { id: generateId(), pointIds: selection }]);
          setPoints(currentPoints); setSelection([]);
        } else if (!selection.includes(targetPoint.id)) { 
          setPoints(currentPoints); 
          setSelection(newSelection); 
        }
        break;
      case 'SEGMENT_FIXED':
        setPoints(currentPoints);
        setPendingPointId(targetPoint.id);
        setModalType('LENGTH');
        setMeasureValue('5');
        setSelection([]); 
        break;
      case 'CIRCLE_FIXED_RADIUS':
        setPoints(currentPoints);
        setPendingPointId(targetPoint.id);
        setModalType('RADIUS');
        setMeasureValue('3');
        setSelection([]);
        break;
    }
  };

  const handleMeasureSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const val = parseFloat(measureValue);
    if (!isNaN(val) && val >= 0) {
      if (modalType === 'LENGTH' || modalType === 'RADIUS') {
        const targetPoint = points.find(p => p.id === pendingPointId);
        if (targetPoint) {
          saveToHistory();
          if (modalType === 'LENGTH') {
            const p2Id = generateId();
            const p2: GeoPoint = { 
              id: p2Id, 
              x: targetPoint.x + val * UNIT_SCALE, 
              y: targetPoint.y, 
              label: getLabel(points.length),
              fixedRefPointId: targetPoint.id, 
              fixedDistance: val               
            };
            setPoints(prev => [...prev, p2]);
            setSegments(prev => [...prev, { id: generateId(), p1Id: pendingPointId!, p2Id, length: val }]);
          } else {
            setCircles(prev => [...prev, { id: generateId(), centerId: pendingPointId!, radius: val }]);
          }
        }
      } else if (modalType === 'ANGLE') {
        const p1Id = selection[0];
        const vertexId = selection[1];
        const p1 = points.find(p => p.id === p1Id);
        const vertex = points.find(p => p.id === vertexId);
        if (p1 && vertex) {
          saveToHistory();
          const rotation = angleDirection === 'CCW' ? -val : val;
          const p3Id = generateId();
          const p3: GeoPoint = { 
            id: p3Id, 
            label: getLabel(points.length),
            x: p1.x, y: p1.y, 
            rotateCenterId: vertex.id,
            rotateSourceId: p1.id,
            rotateAngle: rotation
          };
          setPoints(prev => [...prev, p3]);
          setAngles(prev => [...prev, { 
            id: generateId(), 
            p1Id: p1Id, 
            vertexId: vertexId, 
            p2Id: p3Id, 
            degrees: val, 
            isFixed: true, 
            direction: angleDirection 
          }]);
          setSelection([]);
        }
      } else if (modalType === 'ROTATE_GROUP') {
        const signedAngle = angleDirection === 'CCW' ? -val : val;
        rotateSelectionBy(signedAngle);
      }
    }
    setModalType('NONE');
    setPendingPointId(null);
  };

  const buildGroupForObject = useCallback((objId: string): GroupSelection | null => {
    const poly = polygons.find(p => p.id === objId);
    if (poly) {
      return buildClosureFromPoints(poly.pointIds, { polygons: [poly.id] });
    }
    const seg = segments.find(s => s.id === objId);
    if (seg) {
      return buildClosureFromPoints([seg.p1Id, seg.p2Id], { segments: [seg.id] });
    }
    const circ = circles.find(c => c.id === objId);
    if (circ) {
      const pts = circ.edgeId ? [circ.centerId, circ.edgeId] : [circ.centerId];
      return buildClosureFromPoints(pts, { circles: [circ.id] });
    }
    const ln = lines.find(l => l.id === objId);
    if (ln) {
      const pts = ln.p2Id ? [ln.p1Id, ln.p2Id] : [ln.p1Id];
      return buildClosureFromPoints(pts, { lines: [ln.id] });
    }
    const ang = angles.find(a => a.id === objId);
    if (ang) {
      return buildClosureFromPoints([ang.p1Id, ang.vertexId, ang.p2Id], { angles: [ang.id] });
    }
    const dis = distances.find(d => d.id === objId);
    if (dis) {
      return buildClosureFromPoints([dis.p1Id, dis.p2Id], { distances: [dis.id] });
    }
    return null;
  }, [polygons, segments, circles, lines, angles, distances, buildClosureFromPoints]);

  const handleObjectClick = (objId: string) => {
    setHoveredObj(null);
    const stage = stageRef.current;
    const pos = stage?.getRelativePointerPosition();
    if (tool === 'SELECT') {
      const alreadyInGroup =
        selectedGroup.polygons.includes(objId) ||
        selectedGroup.segments.includes(objId) ||
        selectedGroup.circles.includes(objId) ||
        selectedGroup.lines.includes(objId) ||
        selectedGroup.angles.includes(objId) ||
        selectedGroup.distances.includes(objId);
      if (alreadyInGroup) {
        if (pos) startGroupDrag(pos);
        return;
      }
      const nextGroup = buildGroupForObject(objId);
      if (nextGroup) {
        setSelectedGroup(nextGroup);
        if (pos) startDragForGroup(nextGroup, pos);
      }
      return;
    }
    if (tool === 'MOVE') {
      setActiveStyleId(objId);
      stage?.stopDrag();
      const dragGroup = buildGroupForObject(objId);
      if (dragGroup && pos) {
        startDragForGroup(dragGroup, pos);
      }
      return;
    }
    if (tool === 'DELETE') { saveToHistory(); setSegments(prev => prev.filter(s => s.id !== objId)); setLines(prev => prev.filter(l => l.id !== objId)); setCircles(prev => prev.filter(c => c.id !== objId)); setPolygons(prev => prev.filter(p => p.id !== objId)); setHoveredObj(null); if (stageRef.current) stageRef.current.container().style.cursor = 'default'; return; }
    if (tool === 'VISIBILITY') { toggleVisibility(objId); return; }
    if (tool === 'MIDPOINT') {
       saveToHistory();
       setPoints(prev => [...prev, { 
          id: generateId(), 
          x: 0, y: 0, 
          label: getLabel(prev.length), 
          parentId1: objId, 
          pointType: 'MIDPOINT' 
       }]);
       return;
    }
    if (tool === 'POINT') {
      const pos = stageRef.current.getRelativePointerPosition();
      if (!pos) return;
      saveToHistory();
      const clickedPoly = polygons.find(p => p.id === objId);
      if (clickedPoly) {
        const verts = clickedPoly.pointIds
          .map(id => resolvedPoints.find(p => p.id === id))
          .filter((p): p is NonNullable<typeof p> => !!p);
        let bestProj: { x: number; y: number } | null = null;
        let bestDist = Infinity;
        for (let i = 0; i < verts.length; i++) {
          const v1 = verts[i];
          const v2 = verts[(i + 1) % verts.length];
          const proj = getPointProjectionOnLinearObject(pos, v1, v2, 'segment');
          const d = getDistance(pos, proj);
          if (d < bestDist) {
            bestDist = d;
            bestProj = proj;
          }
        }
        const snapThreshold = (24 * objScale) / stageScale;
        if (bestProj && bestDist <= snapThreshold) {
          setPoints(prev => [...prev, { x: bestProj!.x, y: bestProj!.y, id: generateId(), label: getLabel(prev.length), parentId1: objId }]);
        } else {
          // Clicked well inside the polygon: place a free point there
          setPoints(prev => [...prev, { ...pos, id: generateId(), label: getLabel(prev.length) }]);
        }
        return;
      }
      setPoints(prev => [...prev, { ...pos, id: generateId(), label: getLabel(prev.length), parentId1: objId }]);
      return;
    }
    if (tool === 'INTERSECT') {
      if (objectSelection.includes(objId)) {
        setObjectSelection([]);
        return;
      }
      const newSel = [...objectSelection, objId];
      if (newSel.length === 2) {
        const getGeom = (id: string): GeomShape | null => {
          const coords = getLinearObjectCoords(id, points, segments, lines, circles);
          if (coords) {
            const seg = segments.find(x => x.id === id);
            const ln = lines.find(x => x.id === id);
            let type: 'line' | 'segment' | 'ray' = 'line';
            if (seg) type = 'segment';
            else if (ln?.type === 'RAY') type = 'ray';
            return { type, p1: coords[0], p2: coords[1] };
          }
          const c = circles.find(x => x.id === id);
          if (c) {
            const ctrPt = points.find(p => p.id === c.centerId);
            const ctr = ctrPt ? resolvePointCoords(ctrPt, points, segments, lines, circles) : null;
            if (ctr) {
              let radiusPx = 0;
              if (c.radius !== undefined) radiusPx = c.radius * UNIT_SCALE;
              else if (c.edgeId) {
                const edgPt = points.find(p => p.id === c.edgeId);
                const edg = edgPt ? resolvePointCoords(edgPt, points, segments, lines, circles) : null;
                if (edg) radiusPx = getDistance(ctr, edg);
              }
              return { type: 'circle', center: ctr, radius: radiusPx };
            }
          }
          const poly = polygons.find(pol => pol.id === id);
          if (poly && poly.pointIds.length >= 2) {
            const verts = poly.pointIds
              .map(vid => {
                const vPt = points.find(p => p.id === vid);
                return vPt ? resolvePointCoords(vPt, points, segments, lines, circles) : null;
              })
              .filter((v): v is { x: number; y: number } => !!v);
            if (verts.length >= 2) {
              return { type: 'polygon', verts };
            }
          }
          return null;
        };
        const g1 = getGeom(newSel[0]);
        const g2 = getGeom(newSel[1]);
        if (g1 && g2) {
          const inters = computeGeometryIntersections(g1, g2);
          const duplicateThreshold = Math.max(4, 6 * objScale) / stageScale;
          const newInterEntries = inters
            .map((pt, i) => ({ pt, i }))
            .filter(({ pt }) =>
              !resolvedPoints.some(existing => !existing.hidden && getDistance(existing, pt) <= duplicateThreshold)
            );
          if (newInterEntries.length > 0) {
            saveToHistory();
            setPoints(prev => {
              const usedLabels = new Set(prev.map(p => p.label));
              const getUniqueLabel = () => {
                let idx = 0;
                while (usedLabels.has(getLabel(idx))) idx++;
                const label = getLabel(idx);
                usedLabels.add(label);
                return label;
              };
              const next = [...prev];
              newInterEntries.forEach(({ pt, i }) =>
                next.push({
                  ...pt,
                  id: generateId(),
                  label: getUniqueLabel(),
                  parentId1: newSel[0],
                  parentId2: newSel[1],
                  parentIndex: i,
                  pointType: 'INTERSECT',
                })
              );
              return next;
            });
          }
        }
        setObjectSelection([]);
      } else setObjectSelection(newSel);
    } else if (tool === 'PARALLEL' || tool === 'PERPENDICULAR') {
      if (selection.length === 1) {
        saveToHistory(); setLines(prev => [...prev, { id: generateId(), p1Id: selection[0], refId: objId, type: tool === 'PARALLEL' ? 'PARALLEL' : 'PERPENDICULAR' }]);
        setSelection([]); setObjectSelection([]);
      } else setObjectSelection([objId]);
    }
  };

  const applyZoom = useCallback((newScale: number, centerX: number, centerY: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    const oldScale = stage.scaleX();
    const oldPos = stage.position();
    const worldPoint = { x: (centerX - oldPos.x) / oldScale, y: (centerY - oldPos.y) / oldScale };
    const limitedScale = Math.max(0.05, Math.min(newScale, 20));
    setStageScale(limitedScale);
    setStagePos({ x: centerX - worldPoint.x * limitedScale, y: centerY - worldPoint.y * limitedScale });
  }, []);

  const handleWheel = (e: any) => {
    e.evt.preventDefault();
    const pointer = stageRef.current.getPointerPosition();
    if (pointer) applyZoom(e.evt.deltaY < 0 ? stageScale * 1.15 : stageScale / 1.15, pointer.x, pointer.y);
  };

  const handleTouchMove = (e: any) => {
    const t = e.evt.touches;
    if (t[0] && t[1]) {
      isPanning.current = true;
      const d = Math.sqrt(Math.pow(t[1].clientX - t[0].clientX, 2) + Math.pow(t[1].clientY - t[0].clientY, 2));
      const c = { x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 };
      if (!lastDist.current) { lastDist.current = d; return; }
      applyZoom(stageScale * (d / lastDist.current), c.x, c.y);
      lastDist.current = d;
    }
  };

  const lastDist = useRef(0);

  const getVisibilityOpacity = (hidden?: boolean) => {
    if (tool === 'VISIBILITY') return hidden ? 0.3 : 1;
    return hidden ? 0 : 1;
  };

  const activeObject = useMemo(() => {
    if (!activeStyleId) return null;
    return points.find(p => p.id === activeStyleId) ||
           segments.find(s => s.id === activeStyleId) ||
           lines.find(l => l.id === activeStyleId) ||
           circles.find(c => c.id === activeStyleId) ||
           polygons.find(p => p.id === activeStyleId) ||
           angles.find(a => a.id === activeStyleId) ||
           distances.find(d => d.id === activeStyleId);
  }, [activeStyleId, points, segments, lines, circles, polygons, angles, distances]);

  const getPointLabel = useCallback((id?: string) => {
    if (!id) return '?';
    return points.find(p => p.id === id)?.label || '?';
  }, [points]);

  const getObjectInfo = useCallback((objId: string): { title: string; subtitle: string; description: string; color: string } | null => {
    const pt = resolvedPoints.find(p => p.id === objId);
    if (pt) {
      let subtitle = 'Punto libre';
      let description = 'Arrastra este punto en modo Mover o úsalo para construir segmentos, rectas y polígonos.';
      if (pt.pointType === 'MIDPOINT') {
        subtitle = 'Punto medio / centro';
        description = 'Se calcula automáticamente al centro de sus objetos padre.';
      } else if (pt.pointType === 'INTERSECT') {
        subtitle = 'Punto de intersección';
        description = 'Marca el cruce exacto entre dos figuras geométricas.';
      } else if (pt.fixedRefPointId && pt.fixedDistance !== undefined) {
        subtitle = `Distancia fija: ${pt.fixedDistance.toFixed(2)} u`;
        description = `Se mantiene siempre a ${pt.fixedDistance.toFixed(2)} unidades del punto ${getPointLabel(pt.fixedRefPointId)}.`;
      } else if (pt.rotateCenterId && pt.rotateAngle !== undefined) {
        subtitle = `Rotación: ${Math.abs(pt.rotateAngle).toFixed(1)}°`;
        description = `Gira manteniendo el ángulo fijo respecto al vértice ${getPointLabel(pt.rotateCenterId)}.`;
      } else if (pt.parentId1) {
        subtitle = 'Punto sobre objeto';
        description = 'Solo puede desplazarse sin salirse de la recta, segmento o circunferencia que lo contiene.';
      }
      return {
        title: `Punto ${pt.label}`,
        subtitle,
        description,
        color: pt.color || ((pt.parentId1 || pt.fixedRefPointId || pt.rotateCenterId) ? '#64748b' : '#2563eb'),
      };
    }

    const seg = segments.find(s => s.id === objId);
    if (seg) {
      const p1 = resolvedPoints.find(p => p.id === seg.p1Id);
      const p2 = resolvedPoints.find(p => p.id === seg.p2Id);
      const dist = p1 && p2 ? (getDistance(p1, p2) / UNIT_SCALE).toFixed(2) : null;
      return {
        title: `Segmento ${getPointLabel(seg.p1Id)}${getPointLabel(seg.p2Id)}`,
        subtitle: dist ? `Longitud: ${dist} u` : 'Segmento',
        description: seg.length !== undefined
          ? 'Segmento con longitud fija. Mueve sus extremos para rotarlo conservando la medida.'
          : 'Une dos puntos y actualiza su medida automáticamente al moverlos.',
        color: seg.color || '#0f172a',
      };
    }

    const ln = lines.find(l => l.id === objId);
    if (ln) {
      if (ln.type === 'RAY') {
        return {
          title: `Semirrecta ${getPointLabel(ln.p1Id)}${getPointLabel(ln.p2Id)}`,
          subtitle: `Origen en ${getPointLabel(ln.p1Id)}`,
          description: `Comienza en el punto ${getPointLabel(ln.p1Id)} y se extiende infinitamente pasando por ${getPointLabel(ln.p2Id)}.`,
          color: ln.color || '#475569',
        };
      }
      if (ln.type === 'PARALLEL') {
        return {
          title: `Paralela por ${getPointLabel(ln.p1Id)}`,
          subtitle: 'Recta paralela',
          description: 'Mantiene siempre la misma dirección y pendiente que su recta de referencia.',
          color: ln.color || '#475569',
        };
      }
      if (ln.type === 'PERPENDICULAR') {
        return {
          title: `Perpendicular por ${getPointLabel(ln.p1Id)}`,
          subtitle: 'Recta perpendicular (90°)',
          description: 'Forma siempre un ángulo recto de 90° con respecto a su recta de referencia.',
          color: ln.color || '#475569',
        };
      }
      return {
        title: `Recta ${getPointLabel(ln.p1Id)}${getPointLabel(ln.p2Id)}`,
        subtitle: 'Recta infinita',
        description: 'Se extiende infinitamente en ambas direcciones pasando por sus dos puntos.',
        color: ln.color || '#475569',
      };
    }

    const circ = circles.find(c => c.id === objId);
    if (circ) {
      const ctr = resolvedPoints.find(p => p.id === circ.centerId);
      let rad: number | null = circ.radius !== undefined ? circ.radius : null;
      if (rad === null && ctr && circ.edgeId) {
        const edg = resolvedPoints.find(p => p.id === circ.edgeId);
        if (edg) rad = getDistance(ctr, edg) / UNIT_SCALE;
      }
      return {
        title: `Circunferencia (${getPointLabel(circ.centerId)})`,
        subtitle: rad !== null ? `Radio: ${rad.toFixed(2)} u` : 'Circunferencia',
        description: circ.radius !== undefined
          ? `Centro en ${getPointLabel(circ.centerId)} con radio fijo de ${circ.radius.toFixed(2)} unidades.`
          : `Definida por el centro ${getPointLabel(circ.centerId)} y el punto ${getPointLabel(circ.edgeId)} en su borde.`,
        color: circ.color || '#2563eb',
      };
    }

    const poly = polygons.find(p => p.id === objId);
    if (poly) {
      const names = poly.pointIds.map(id => getPointLabel(id)).join('');
      const count = poly.pointIds.length;
      const typeName = count === 3 ? 'Triángulo' : count === 4 ? 'Cuadrilátero' : count === 5 ? 'Pentágono' : count === 6 ? 'Hexágono' : 'Polígono';
      return {
        title: `${typeName} ${names}`,
        subtitle: `${count} vértices`,
        description: 'Figura cerrada. Haz clic en modo Mover para cambiar su color o visibilidad.',
        color: poly.color || '#2563eb',
      };
    }

    const ang = angles.find(a => a.id === objId);
    if (ang) {
      const p1 = resolvedPoints.find(p => p.id === ang.p1Id);
      const v = resolvedPoints.find(p => p.id === ang.vertexId);
      const p2 = resolvedPoints.find(p => p.id === ang.p2Id);
      let deg = ang.degrees;
      if (!ang.isFixed && p1 && v && p2) {
        const angStart = Math.atan2(p1.y - v.y, p1.x - v.x) * (180 / Math.PI);
        const angEnd = Math.atan2(p2.y - v.y, p2.x - v.x) * (180 / Math.PI);
        deg = angEnd - angStart;
        if (deg < 0) deg += 360;
      }
      return {
        title: `Ángulo ${getPointLabel(ang.p1Id)}${getPointLabel(ang.vertexId)}${getPointLabel(ang.p2Id)}`,
        subtitle: `Amplitud: ${deg.toFixed(1)}°`,
        description: ang.isFixed
          ? `Ángulo fijo con vértice en ${getPointLabel(ang.vertexId)} (${ang.direction === 'CCW' ? 'antihorario' : 'horario'}).`
          : `Mide dinámicamente la abertura entre los rayos desde el vértice ${getPointLabel(ang.vertexId)}.`,
        color: ang.color || '#f97316',
      };
    }

    const dis = distances.find(d => d.id === objId);
    if (dis) {
      const p1 = resolvedPoints.find(p => p.id === dis.p1Id);
      const p2 = resolvedPoints.find(p => p.id === dis.p2Id);
      const val = p1 && p2 ? (getDistance(p1, p2) / UNIT_SCALE).toFixed(2) : null;
      return {
        title: `Distancia ${getPointLabel(dis.p1Id)}${getPointLabel(dis.p2Id)}`,
        subtitle: val ? `${val} unidades` : 'Medida de distancia',
        description: 'Etiqueta de medición en tiempo real. Puedes arrastrarla en modo Mover.',
        color: dis.color || '#1e293b',
      };
    }

    return null;
  }, [resolvedPoints, segments, lines, circles, polygons, angles, distances, getPointLabel]);

  const activeObjectInfo = useMemo(() => {
    if (!activeStyleId) return null;
    return getObjectInfo(activeStyleId);
  }, [activeStyleId, getObjectInfo]);

  const isTracing = selection.length > 0 || objectSelection.length > 0 || !!marquee || activeRotateAngle !== null;

  const handleObjectMouseEnter = useCallback((e: any, objId: string) => {
    const stage = e.target.getStage();
    if (stage) stage.container().style.cursor = 'pointer';
    if (isTracing) {
      setHoveredObj(null);
      return;
    }
    const info = getObjectInfo(objId);
    if (!info) return;
    setHoveredObj({
      id: objId,
      ...info,
      x: e.evt.clientX,
      y: e.evt.clientY,
    });
  }, [getObjectInfo, isTracing]);

  const handleObjectMouseMove = useCallback((e: any, objId: string) => {
    if (isTracing) {
      setHoveredObj(null);
      return;
    }
    setHoveredObj(prev => {
      if (!prev || prev.id !== objId) {
        const info = getObjectInfo(objId);
        if (!info) return null;
        return { id: objId, ...info, x: e.evt.clientX, y: e.evt.clientY };
      }
      return { ...prev, x: e.evt.clientX, y: e.evt.clientY };
    });
  }, [getObjectInfo, isTracing]);

  const handleObjectMouseLeave = useCallback((e: any) => {
    const stage = e.target.getStage();
    if (stage) stage.container().style.cursor = 'default';
    setHoveredObj(null);
  }, []);

  const constrainLabelOffset = (dx: number, dy: number, max: number) => {
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d <= max) return { x: dx, y: dy };
    const factor = max / d;
    return { x: dx * factor, y: dy * factor };
  };

  const getHoverTooltipStyle = () => {
    if (!hoveredObj) return {};
    const cardW = isProjectionMode ? 310 : 250;
    const cardH = isProjectionMode ? 150 : 120;
    const left = hoveredObj.x + 18 + cardW > stageSize.width
      ? Math.max(12, hoveredObj.x - cardW - 18)
      : hoveredObj.x + 18;
    const top = hoveredObj.y + 18 + cardH > stageSize.height
      ? Math.max(12, hoveredObj.y - cardH - 18)
      : hoveredObj.y + 18;
    return { left: `${left}px`, top: `${top}px` };
  };

  return (
    <div className="w-full h-full bg-slate-50 overflow-hidden relative touch-none select-none font-sans">
      <Toolbar
        currentTool={tool}
        setTool={(t) => {
          setTool(t);
          setSelection([]);
          setObjectSelection([]);
          setActiveStyleId(null);
          if (t !== 'SELECT') clearGroupSelection();
        }}
        onClear={clearAll}
        onUndo={undo}
        canUndo={history.length > 0}
        isFolded={isToolbarFolded}
        onFoldChange={setIsToolbarFolded}
        isProjectionMode={isProjectionMode}
      />

      <div className={`absolute bottom-6 right-6 z-20 flex flex-col transition-all duration-200 ${isProjectionMode ? 'gap-3 opacity-90 hover:opacity-100' : 'gap-2 opacity-100'}`}>
        <button
          onClick={toggleProjection}
          className={`${isProjectionMode ? 'w-16 h-16 rounded-2xl' : 'w-14 h-14 rounded-xl'} shadow-lg flex flex-col items-center justify-center transition-all active:scale-95 ${
            isProjectionMode
              ? 'bg-amber-500 text-white active:bg-amber-600 ring-2 ring-amber-200'
              : 'bg-slate-900 text-white active:bg-slate-800 hover:bg-slate-800'
          }`}
          title={isProjectionMode ? 'Salir de proyección (Esc)' : 'Modo proyección (pantalla completa)'}
          aria-label={isProjectionMode ? 'Salir de proyección' : 'Proyectar en pantalla completa'}
        >
          {isProjectionMode ? (
            <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 3v3a2 2 0 0 1-2 2H3" />
              <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
              <path d="M3 16h3a2 2 0 0 1 2 2v3" />
              <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
            </svg>
          ) : (
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 8V5a2 2 0 0 1 2-2h3" />
              <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
              <path d="M3 16v3a2 2 0 0 0 2 2h3" />
              <path d="M21 16v3a2 2 0 0 1-2 2h-3" />
            </svg>
          )}
          <span className={`font-black uppercase leading-none mt-1 tracking-tight ${isProjectionMode ? 'text-[10px]' : 'text-[8.5px]'}`}>
            {isProjectionMode ? 'Salir' : 'Proy.'}
          </span>
        </button>
        <button
          onClick={() => applyZoom(stageScale * 1.3, stageSize.width / 2, stageSize.height / 2)}
          className={`${isProjectionMode ? 'w-16 h-16 rounded-2xl' : 'w-14 h-14 rounded-xl'} bg-white/95 shadow-lg flex flex-col items-center justify-center active:bg-blue-100 hover:bg-blue-50 transition-colors border border-slate-200/80`}
          title="Acercar vista"
        >
          <span className={isProjectionMode ? 'text-2xl leading-none' : 'text-xl leading-none'}>➕</span>
          <span className={`font-bold text-slate-600 uppercase leading-none mt-1 ${isProjectionMode ? 'text-[9px]' : 'text-[7.5px]'}`}>Más</span>
        </button>
        <button
          onClick={() => applyZoom(stageScale / 1.3, stageSize.width / 2, stageSize.height / 2)}
          className={`${isProjectionMode ? 'w-16 h-16 rounded-2xl' : 'w-14 h-14 rounded-xl'} bg-white/95 shadow-lg flex flex-col items-center justify-center active:bg-blue-100 hover:bg-blue-50 transition-colors border border-slate-200/80`}
          title="Alejar vista"
        >
          <span className={isProjectionMode ? 'text-2xl leading-none' : 'text-xl leading-none'}>➖</span>
          <span className={`font-bold text-slate-600 uppercase leading-none mt-1 ${isProjectionMode ? 'text-[9px]' : 'text-[7.5px]'}`}>Menos</span>
        </button>
        <button
          onClick={() => { setStageScale(1); setStagePos({ x: 0, y: 0 }); }}
          className={`${isProjectionMode ? 'w-16 h-16 rounded-2xl' : 'w-14 h-14 rounded-xl'} bg-white/95 shadow-lg flex flex-col items-center justify-center active:bg-blue-100 hover:bg-blue-50 transition-colors border border-slate-200/80`}
          title="Restablecer zoom y centrar vista"
        >
          <span className={isProjectionMode ? 'text-2xl leading-none' : 'text-xl leading-none'}>🏠</span>
          <span className={`font-bold text-slate-600 uppercase leading-none mt-1 ${isProjectionMode ? 'text-[9px]' : 'text-[7.5px]'}`}>Inicio</span>
        </button>
        {!isProjectionMode && (
          <button 
            onClick={() => window.open('https://www.youtube.com/watch?v=cx_gSpGCMX4', '_blank')} 
            className="w-14 h-14 bg-blue-600 shadow-lg rounded-xl flex flex-col items-center justify-center active:bg-blue-700 hover:bg-blue-500 transition-colors text-white"
            title="Manual de Usuario"
          >
            <span className="text-xl leading-none">❓</span>
            <span className="text-[7.5px] font-bold uppercase leading-none mt-1">Ayuda</span>
          </button>
        )}
      </div>

      {activeStyleId && (
        <div
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 transition-all duration-300"
          style={{ paddingLeft: `${toolbarWidth}px` }}
        >
          <div className={`bg-white shadow-2xl border border-slate-200 rounded-2xl flex items-center ${isProjectionMode ? 'p-3 gap-4' : 'p-2.5 gap-3'}`}>
            {activeObjectInfo && (
              <div className="pr-3 border-r border-slate-200 flex items-center gap-2">
                <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: activeObjectInfo.color }} />
                <div className="leading-tight">
                  <div className={`font-black text-slate-800 whitespace-nowrap ${isProjectionMode ? 'text-base' : 'text-xs'}`}>
                    {activeObjectInfo.title}
                  </div>
                  <div className={`font-semibold text-slate-500 whitespace-nowrap ${isProjectionMode ? 'text-xs' : 'text-[10px]'}`}>
                    {activeObjectInfo.subtitle}
                  </div>
                </div>
              </div>
            )}
            <div className="flex gap-1 items-center pr-3 border-r border-slate-100">
               <button 
                onClick={() => toggleVisibility(activeStyleId)} 
                className={`${isProjectionMode ? 'w-12 h-12 text-2xl' : 'w-10 h-10 text-lg'} rounded-xl flex items-center justify-center active:scale-90 transition-all ${activeObject?.hidden ? 'bg-amber-100 text-amber-600' : 'bg-slate-100 text-slate-500'}`}
                title="Alternar Visibilidad"
               >
                 {activeObject?.hidden ? '👁️‍🗨️' : '👁️'}
               </button>
            </div>
            <div className="flex gap-2">
              {COLORS.map(c => (
                <button 
                  key={c.value} 
                  onClick={() => updateColor(c.value)} 
                  className={`${isProjectionMode ? 'w-10 h-10' : 'w-8 h-8'} rounded-full border-2 border-white shadow-sm active:scale-90 transition-transform`} 
                  style={{ backgroundColor: c.value }}
                  title={c.name}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {hoveredObj && !isTracing && (
        <div
          className={`fixed z-[110] pointer-events-none bg-slate-900/95 text-white rounded-2xl shadow-2xl border border-white/20 backdrop-blur-md transition-opacity duration-100 ${
            isProjectionMode ? 'w-[310px] p-4' : 'w-[250px] p-3.5'
          }`}
          style={getHoverTooltipStyle()}
        >
          <div className="flex items-center gap-2.5">
            <span
              className={`${isProjectionMode ? 'w-4 h-4' : 'w-3.5 h-3.5'} rounded-full shrink-0 border-2 border-white/80`}
              style={{ backgroundColor: hoveredObj.color }}
            />
            <div className={`font-black text-white leading-tight ${isProjectionMode ? 'text-xl' : 'text-base'}`}>
              {hoveredObj.title}
            </div>
          </div>
          <div className={`font-bold text-blue-300 mt-1 ${isProjectionMode ? 'text-sm' : 'text-xs'}`}>
            {hoveredObj.subtitle}
          </div>
          <p className={`text-slate-200 leading-snug mt-1.5 ${isProjectionMode ? 'text-sm' : 'text-xs'}`}>
            {hoveredObj.description}
          </p>
        </div>
      )}

      {(hasGroupSelection || (tool === 'SELECT' && clipboard)) && (
        <div
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 transition-all duration-300 max-w-[92vw]"
          style={{ paddingLeft: `${toolbarWidth}px` }}
        >
          <div className={`bg-white/95 backdrop-blur-xl shadow-2xl border border-slate-200 rounded-2xl flex flex-wrap items-center justify-center ${isProjectionMode ? 'p-2.5 gap-2' : 'p-2 gap-1.5'}`}>
            {hasGroupSelection && (
              <>
                <span className="px-2 py-1 rounded-lg bg-blue-50 text-blue-700 font-black text-[10px] uppercase tracking-wider whitespace-nowrap">
                  {selectedGroup.points.length} {selectedGroup.points.length === 1 ? 'pto' : 'ptos'}
                </span>
                <button
                  onClick={copySelection}
                  className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-800 text-[10px] font-extrabold uppercase flex items-center gap-1 active:scale-95 transition-all whitespace-nowrap"
                  title="Copiar selección (Ctrl+C)"
                >
                  <span>{copyFeedback ? '✓ Copiado' : 'Copiar'}</span>
                </button>
              </>
            )}
            <button
              onClick={pasteClipboard}
              disabled={!clipboard}
              className={`px-2.5 py-2 rounded-xl text-[10px] font-extrabold uppercase flex items-center gap-1 transition-all whitespace-nowrap ${
                clipboard
                  ? 'bg-blue-600 text-white hover:bg-blue-700 active:scale-95 shadow-sm'
                  : 'bg-slate-100 text-slate-300 cursor-not-allowed'
              }`}
              title="Pegar copia (Ctrl+V)"
            >
              <span>Pegar</span>
            </button>
            {hasGroupSelection && (
              <>
                <button
                  onClick={duplicateSelection}
                  className="px-2.5 py-2 rounded-xl bg-indigo-100 hover:bg-indigo-200 text-indigo-800 text-[10px] font-extrabold uppercase active:scale-95 transition-all whitespace-nowrap"
                  title="Duplicar figura al lado"
                >
                  Duplicar
                </button>
                <div className="w-px h-6 bg-slate-200 mx-0.5 hidden sm:block" />
                <button
                  onClick={() => rotateSelectionBy(-15)}
                  className="px-2 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-[10px] font-extrabold active:scale-95 transition-all whitespace-nowrap"
                  title="Girar 15° antihorario"
                >
                  ↺ 15°
                </button>
                <button
                  onClick={() => rotateSelectionBy(15)}
                  className="px-2 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-[10px] font-extrabold active:scale-95 transition-all whitespace-nowrap"
                  title="Girar 15° horario"
                >
                  ↻ 15°
                </button>
                <button
                  onClick={() => rotateSelectionBy(90)}
                  className="px-2 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-extrabold active:scale-95 transition-all whitespace-nowrap"
                  title="Girar 90° horario"
                >
                  ↻ 90°
                </button>
                <button
                  onClick={() => {
                    setMeasureValue('45');
                    setModalType('ROTATE_GROUP');
                  }}
                  className="px-2 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-extrabold active:scale-95 transition-all whitespace-nowrap shadow-sm"
                  title="Girar ángulo exacto"
                >
                  Girar °
                </button>
                <div className="w-px h-6 bg-slate-200 mx-0.5 hidden sm:block" />
                <button
                  onClick={deleteSelection}
                  className="px-2.5 py-2 rounded-xl bg-red-100 hover:bg-red-200 text-red-700 text-[10px] font-extrabold uppercase active:scale-95 transition-all whitespace-nowrap"
                  title="Borrar selección (Supr)"
                >
                  Borrar
                </button>
                <button
                  onClick={clearGroupSelection}
                  className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 font-black text-xs flex items-center justify-center active:scale-95 transition-all"
                  title="Quitar selección (Esc)"
                >
                  ✕
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <Stage 
        width={stageSize.width} height={stageSize.height} 
        onPointerDown={(e) => {
          setHoveredObj(null);
          const stage = e.target.getStage();
          if (!stage) return;
          if (e.target === stage) {
            if (tool === 'SELECT') {
              const pos = stage.getRelativePointerPosition();
              if (!pos) return;
              if (
                selectionBounds &&
                pos.x >= selectionBounds.minX &&
                pos.x <= selectionBounds.maxX &&
                pos.y >= selectionBounds.minY &&
                pos.y <= selectionBounds.maxY
              ) {
                startGroupDrag(pos);
              } else {
                clearGroupSelection();
                const box = { x1: pos.x, y1: pos.y, x2: pos.x, y2: pos.y };
                marqueeRef.current = box;
                setMarquee(box);
              }
              return;
            }
            handleInteraction(stage);
          }
        }}
        onPointerMove={(e) => {
          if (lastDist.current > 0 || isPanning.current) return;
          const stage = e.target.getStage();
          const pos = stage?.getRelativePointerPosition();
          if (!pos) return;

          if (groupRotateRef.current) {
            const rot = groupRotateRef.current;
            if (!rot.savedHistory) {
              saveToHistory();
              rot.savedHistory = true;
            }
            const curAngleDeg = Math.atan2(pos.y - rot.pivot.y, pos.x - rot.pivot.x) * (180 / Math.PI);
            const deltaDeg = curAngleDeg - rot.startAngleDeg;
            applyGroupTransformFromSnapshot(rot.snapshotPoints, rot.selectedPointSet, rot.selectedAllIdSet, (base) =>
              rotatePoint(rot.pivot, base, deltaDeg)
            );
            const normalized = Math.round(((deltaDeg % 360) + 540) % 360 - 180);
            setActiveRotateAngle(normalized);
            return;
          }

          if (groupDragRef.current) {
            const drag = groupDragRef.current;
            const dx = pos.x - drag.startPos.x;
            const dy = pos.y - drag.startPos.y;
            if (!drag.savedHistory && (Math.abs(dx) > 1 || Math.abs(dy) > 1)) {
              saveToHistory();
              drag.savedHistory = true;
            }
            if (drag.savedHistory) {
              applyGroupTransformFromSnapshot(drag.snapshotPoints, drag.selectedPointSet, drag.selectedAllIdSet, (base) => ({
                x: base.x + dx,
                y: base.y + dy,
              }));
            }
            return;
          }

          if (marqueeRef.current) {
            const nextBox = { ...marqueeRef.current, x2: pos.x, y2: pos.y };
            marqueeRef.current = nextBox;
            setMarquee(nextBox);
          }
        }}
        onPointerUp={() => {
          endPointerInteractions();
          if (marqueeRef.current) {
            const box = marqueeRef.current;
            marqueeRef.current = null;
            setMarquee(null);
            const minX = Math.min(box.x1, box.x2);
            const maxX = Math.max(box.x1, box.x2);
            const minY = Math.min(box.y1, box.y2);
            const maxY = Math.max(box.y1, box.y2);
            if (maxX - minX > 4 / stageScale || maxY - minY > 4 / stageScale) {
              const insidePoints = resolvedPoints
                .filter(p => !p.hidden && p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY)
                .map(p => p.id);
              if (insidePoints.length > 0) {
                setSelectedGroup(buildClosureFromPoints(insidePoints));
              } else {
                clearGroupSelection();
              }
            }
          }
        }}
        ref={stageRef} scaleX={stageScale} scaleY={stageScale} x={stagePos.x} y={stagePos.y} 
        draggable={tool === 'MOVE' && selection.length === 0 && !isInteractingWithObject} onWheel={handleWheel} onTouchMove={handleTouchMove} onTouchEnd={() => { lastDist.current = 0; setTimeout(() => isPanning.current = false, 100); }} 
        onDragStart={(e) => {
          setHoveredObj(null);
          if (e.target === e.currentTarget && (groupDragRef.current || groupRotateRef.current || marqueeRef.current)) {
            e.target.stopDrag();
          }
        }}
        onDragEnd={(e) => { if (e.target === e.currentTarget) setStagePos({ x: e.target.x(), y: e.target.y() }); }}
        onMouseLeave={() => setHoveredObj(null)}
      >
        <Layer>
          <Group opacity={0.3} listening={false}>
            {Array.from({length: 41}).map((_, i) => (
              <React.Fragment key={i}>
                <Line points={[(i-20)*UNIT_SCALE*4, -5000, (i-20)*UNIT_SCALE*4, 5000]} stroke="#64748b" strokeWidth={1} />
                <Line points={[-5000, (i-20)*UNIT_SCALE*4, 5000, (i-20)*UNIT_SCALE*4]} stroke="#64748b" strokeWidth={1} />
              </React.Fragment>
            ))}
          </Group>

          {polygons.map(poly => {
            const polyPoints = poly.pointIds.map(id => resolvedPoints.find(p => p.id === id)).filter(p => !!p);
            if (polyPoints.length < 3) return null;
            const op = getVisibilityOpacity(poly.hidden);
            if (op === 0) return null;
            const isSelected = activeStyleId === poly.id || objectSelection.includes(poly.id) || selectedGroup.polygons.includes(poly.id);
            const isHovered = hoveredObj?.id === poly.id;
            const color = poly.color || '#2563eb';
            return (
              <Line
                key={poly.id}
                points={polyPoints.flatMap(p => [p!.x, p!.y])}
                fill={color + (isHovered ? '40' : '26')}
                closed
                stroke={isSelected ? '#f97316' : color}
                strokeWidth={((isSelected || isHovered ? 4.5 : 2.5) * objScale) / stageScale}
                onPointerDown={(e) => { e.cancelBubble = true; handleObjectClick(poly.id); }}
                onMouseEnter={(e) => handleObjectMouseEnter(e, poly.id)}
                onMouseMove={(e) => handleObjectMouseMove(e, poly.id)}
                onMouseLeave={handleObjectMouseLeave}
                opacity={op}
              />
            );
          })}

          {lines.map(l => {
            const coords = resolveLineCoordsInternal(l, points, segments, lines, circles);
            if (!coords) return null;
            const op = getVisibilityOpacity(l.hidden);
            if (op === 0) return null;
            const dx = coords[1].x - coords[0].x, dy = coords[1].y - coords[0].y, len = 20000;
            const pts = l.type === 'RAY' ? [coords[0].x, coords[0].y, coords[0].x + dx*len, coords[0].y + dy*len] : [coords[0].x - dx*len, coords[0].y - dy*len, coords[0].x + dx*len, coords[0].y + dy*len];
            const isSelected = activeStyleId === l.id || objectSelection.includes(l.id) || selectedGroup.lines.includes(l.id);
            const isHovered = hoveredObj?.id === l.id;
            return (
              <Group key={l.id} opacity={op}>
                <Line
                  points={pts}
                  stroke="transparent"
                  strokeWidth={(30 * objScale) / stageScale}
                  onPointerDown={(e) => { e.cancelBubble = true; handleObjectClick(l.id); }}
                  onMouseEnter={(e) => handleObjectMouseEnter(e, l.id)}
                  onMouseMove={(e) => handleObjectMouseMove(e, l.id)}
                  onMouseLeave={handleObjectMouseLeave}
                />
                <Line
                  points={pts}
                  stroke={isSelected ? '#f97316' : (l.color || '#475569')}
                  strokeWidth={((isSelected || isHovered ? 4.5 : 2.5) * objScale) / stageScale}
                  listening={false}
                />
              </Group>
            );
          })}

          {segments.map(s => {
            const p1 = resolvedPoints.find(p => p.id === s.p1Id), p2 = resolvedPoints.find(p => p.id === s.p2Id);
            if (!p1 || !p2) return null;
            const op = getVisibilityOpacity(s.hidden);
            if (op === 0) return null;
            const dist = (getDistance(p1, p2) / UNIT_SCALE).toFixed(2);
            const isSelected = activeStyleId === s.id || objectSelection.includes(s.id) || selectedGroup.segments.includes(s.id);
            const isHovered = hoveredObj?.id === s.id;
            const offset = s.labelOffset || { x: 0, y: (-30 * objScale) / stageScale };
            return (
              <Group key={s.id} opacity={op}>
                <Line
                  points={[p1.x, p1.y, p2.x, p2.y]}
                  stroke="transparent"
                  strokeWidth={(30 * objScale) / stageScale}
                  onPointerDown={(e) => { e.cancelBubble = true; handleObjectClick(s.id); }}
                  onMouseEnter={(e) => handleObjectMouseEnter(e, s.id)}
                  onMouseMove={(e) => handleObjectMouseMove(e, s.id)}
                  onMouseLeave={handleObjectMouseLeave}
                />
                <Line
                  points={[p1.x, p1.y, p2.x, p2.y]}
                  stroke={isSelected ? '#f97316' : (s.color || '#0f172a')}
                  strokeWidth={((isSelected || isHovered ? 6.5 : 4) * objScale) / stageScale}
                  lineCap="round"
                  listening={false}
                />
                <Text 
                  text={dist} 
                  x={(p1.x + p2.x) / 2 + offset.x} 
                  y={(p1.y + p2.y) / 2 + offset.y} 
                  fontSize={(22 * objScale) / stageScale}
                  fill={s.color || '#0f172a'}
                  stroke="white"
                  strokeWidth={(4 * objScale) / stageScale}
                  fillAfterStrokeEnabled={true}
                  fontStyle="bold"
                  align="center" 
                  draggable={tool === 'MOVE'}
                  onDragMove={(e) => {
                    const rawX = e.target.x() - (p1.x + p2.x) / 2;
                    const rawY = e.target.y() - (p1.y + p2.y) / 2;
                    const constrained = constrainLabelOffset(rawX, rawY, (MAX_LABEL_OFFSET * objScale) / stageScale);
                    setSegments(prev => prev.map(seg => seg.id === s.id ? { ...seg, labelOffset: constrained } : seg));
                  }}
                  onPointerDown={(e) => e.cancelBubble = true}
                  onMouseEnter={(e) => handleObjectMouseEnter(e, s.id)}
                  onMouseMove={(e) => handleObjectMouseMove(e, s.id)}
                  onMouseLeave={handleObjectMouseLeave}
                />
              </Group>
            );
          })}

          {distances.map(d => {
            const p1 = resolvedPoints.find(p => p.id === d.p1Id), p2 = resolvedPoints.find(p => p.id === d.p2Id);
            if (!p1 || !p2) return null;
            const op = getVisibilityOpacity(d.hidden);
            if (op === 0) return null;
            const offset = d.labelOffset || { x: 0, y: (-30 * objScale) / stageScale };
            return (
              <Group key={d.id} opacity={op}>
                 <Text 
                   text={`${(getDistance(p1, p2) / UNIT_SCALE).toFixed(2)} u`} 
                   x={(p1.x + p2.x) / 2 + offset.x} 
                   y={(p1.y + p2.y) / 2 + offset.y} 
                   fontSize={(22 * objScale) / stageScale}
                   fill={d.color || "#1e293b"}
                   stroke="white"
                   strokeWidth={(4 * objScale) / stageScale}
                   fillAfterStrokeEnabled={true}
                   fontStyle="italic bold" 
                   draggable={tool === 'MOVE'}
                   onDragMove={(e) => {
                     const rawX = e.target.x() - (p1.x + p2.x) / 2;
                     const rawY = e.target.y() - (p1.y + p2.y) / 2;
                     const constrained = constrainLabelOffset(rawX, rawY, (MAX_LABEL_OFFSET * objScale) / stageScale);
                     setDistances(prev => prev.map(dis => dis.id === d.id ? { ...dis, labelOffset: constrained } : dis));
                   }}
                   onPointerDown={(e) => { e.cancelBubble = true; handleObjectClick(d.id); }}
                   onMouseEnter={(e) => handleObjectMouseEnter(e, d.id)}
                   onMouseMove={(e) => handleObjectMouseMove(e, d.id)}
                   onMouseLeave={handleObjectMouseLeave}
                 />
              </Group>
            );
          })}

          {angles.map(a => {
            const p1 = resolvedPoints.find(p => p.id === a.p1Id), v = resolvedPoints.find(p => p.id === a.vertexId), p2 = resolvedPoints.find(p => p.id === a.p2Id);
            if (!p1 || !v || !p2) return null;
            const op = getVisibilityOpacity(a.hidden);
            if (op === 0) return null;
            const angStart = Math.atan2(p1.y - v.y, p1.x - v.x) * (180 / Math.PI);
            const angEnd = Math.atan2(p2.y - v.y, p2.x - v.x) * (180 / Math.PI);
            let sweepAngle = a.degrees;
            let startRotation = angStart;
            if (a.isFixed) {
                if (a.direction === 'CCW') startRotation = angEnd;
                else startRotation = angStart;
            } else {
                sweepAngle = angEnd - angStart;
                if (sweepAngle < 0) sweepAngle += 360;
            }
            const isHovered = hoveredObj?.id === a.id;
            const offset = a.labelOffset || { x: (65 * objScale) / stageScale, y: (-24 * objScale) / stageScale };
            return (
              <Group key={a.id} opacity={op}>
                <Arc
                  x={v.x}
                  y={v.y}
                  innerRadius={0}
                  outerRadius={(60 * objScale) / stageScale}
                  angle={sweepAngle}
                  rotation={startRotation}
                  fill={(a.color || '#f97316') + (isHovered ? '55' : '33')}
                  stroke={a.color || '#f97316'}
                  strokeWidth={((isHovered ? 3.5 : 2.5) * objScale) / stageScale}
                  onPointerDown={(e) => { e.cancelBubble = true; handleObjectClick(a.id); }}
                  onMouseEnter={(e) => handleObjectMouseEnter(e, a.id)}
                  onMouseMove={(e) => handleObjectMouseMove(e, a.id)}
                  onMouseLeave={handleObjectMouseLeave}
                />
                <Text 
                  text={`${a.isFixed ? a.degrees.toFixed(1) : sweepAngle.toFixed(1)}°`} 
                  x={v.x + offset.x} 
                  y={v.y + offset.y} 
                  fontSize={(21 * objScale) / stageScale}
                  fill={a.color || '#f97316'}
                  stroke="white"
                  strokeWidth={(4 * objScale) / stageScale}
                  fillAfterStrokeEnabled={true}
                  fontStyle="bold" 
                  draggable={tool === 'MOVE'}
                  onDragMove={(e) => {
                    const rawX = e.target.x() - v.x;
                    const rawY = e.target.y() - v.y;
                    const constrained = constrainLabelOffset(rawX, rawY, ((MAX_LABEL_OFFSET + 30) * objScale) / stageScale);
                    setAngles(prev => prev.map(ang => ang.id === a.id ? { ...ang, labelOffset: constrained } : ang));
                  }}
                  onPointerDown={(e) => e.cancelBubble = true}
                  onMouseEnter={(e) => handleObjectMouseEnter(e, a.id)}
                  onMouseMove={(e) => handleObjectMouseMove(e, a.id)}
                  onMouseLeave={handleObjectMouseLeave}
                />
              </Group>
            );
          })}

          {circles.map(c => {
            const ctr = resolvedPoints.find(p => p.id === c.centerId);
            if (!ctr) return null;
            const op = getVisibilityOpacity(c.hidden);
            if (op === 0) return null;
            let r = c.radius ? c.radius * UNIT_SCALE : 0;
            if (!r && c.edgeId) {
              const edg = resolvedPoints.find(p => p.id === c.edgeId);
              if (edg) r = getDistance(ctr, edg);
            }
            const isSelected = activeStyleId === c.id || objectSelection.includes(c.id) || selectedGroup.circles.includes(c.id);
            const isHovered = hoveredObj?.id === c.id;
            return (
              <Group key={c.id} opacity={op}>
                <Circle
                  x={ctr.x}
                  y={ctr.y}
                  radius={r}
                  stroke="transparent"
                  strokeWidth={(30 * objScale) / stageScale}
                  onPointerDown={(e) => { e.cancelBubble = true; handleObjectClick(c.id); }}
                  onMouseEnter={(e) => handleObjectMouseEnter(e, c.id)}
                  onMouseMove={(e) => handleObjectMouseMove(e, c.id)}
                  onMouseLeave={handleObjectMouseLeave}
                />
                <Circle
                  x={ctr.x}
                  y={ctr.y}
                  radius={r}
                  stroke={isSelected ? '#f97316' : (c.color || '#2563eb')}
                  strokeWidth={((isSelected || isHovered ? 4.5 : 2.5) * objScale) / stageScale}
                  fill={(c.color || '#2563eb') + (isHovered ? '1A' : '0D')}
                  listening={false}
                />
              </Group>
            );
          })}

          {resolvedPoints.map(p => {
            const op = getVisibilityOpacity(p.hidden);
            if (op === 0) return null;
            const isSelected = activeStyleId === p.id || selection.includes(p.id) || p.id === pendingPointId || selectedGroup.points.includes(p.id);
            const isHovered = hoveredObj?.id === p.id;
            const isDynamic = !!(p.parentId1 || p.fixedRefPointId || p.rotateCenterId);
            const ptRadius = ((isSelected ? 11 : isHovered ? 10 : 8.5) * objScale) / stageScale;
            
            return (
              <Group key={p.id} x={p.x} y={p.y} 
                draggable={tool === 'MOVE' && !p.parentId2 && p.pointType !== 'MIDPOINT'} 
                onDragStart={() => setHoveredObj(null)}
                onDragMove={(e) => {
                  const stage = e.target.getStage();
                  const rawPos = stage.getRelativePointerPosition();
                  if (!rawPos) return;

                  setPoints(prev => prev.map(pt => {
                    if (pt.id !== p.id) return pt;
                    if (pt.parentId1 && !pt.parentId2 && pt.pointType !== 'MIDPOINT') {
                        const resPt = resolvePointCoords({ ...pt, x: rawPos.x, y: rawPos.y }, points, segments, lines, circles);
                        if (resPt) return { ...pt, x: resPt.x, y: resPt.y };
                    }
                    return { ...pt, x: rawPos.x, y: rawPos.y };
                  }));
                }} 
                onPointerDown={(e) => { e.cancelBubble = true; handleInteraction(e.target.getStage(), p.id); }}
                onMouseEnter={(e) => handleObjectMouseEnter(e, p.id)}
                onMouseMove={(e) => handleObjectMouseMove(e, p.id)}
                onMouseLeave={handleObjectMouseLeave}
                opacity={op}
              >
                <Circle radius={Math.max(30, 26 * objScale) / stageScale} fill="transparent" />
                <Circle
                  radius={ptRadius}
                  fill={isSelected ? '#f97316' : (p.color || (isDynamic ? "#64748b" : "#2563eb"))}
                  stroke="white"
                  strokeWidth={(2.5 * objScale) / stageScale}
                  shadowColor={isSelected || isHovered ? '#f97316' : '#0f172a'}
                  shadowBlur={isSelected || isHovered ? 12 : 3}
                  shadowOpacity={isSelected || isHovered ? 0.6 : 0.25}
                />
                <Text
                  text={p.label}
                  x={(14 * objScale) / stageScale}
                  y={(-30 * objScale) / stageScale}
                  fontSize={(18 * objScale) / stageScale}
                  fontStyle="bold"
                  fill="#0f172a"
                  stroke="white"
                  strokeWidth={(4.5 * objScale) / stageScale}
                  fillAfterStrokeEnabled={true}
                />
              </Group>
            );
          })}
          {marquee && (
            <Rect
              x={Math.min(marquee.x1, marquee.x2)}
              y={Math.min(marquee.y1, marquee.y2)}
              width={Math.abs(marquee.x2 - marquee.x1)}
              height={Math.abs(marquee.y2 - marquee.y1)}
              fill="rgba(37, 99, 235, 0.12)"
              stroke="#2563eb"
              strokeWidth={1.8 / stageScale}
              dash={[6 / stageScale, 4 / stageScale]}
              listening={false}
            />
          )}

          {selectionBounds && (
            <Group>
              <Rect
                x={selectionBounds.minX}
                y={selectionBounds.minY}
                width={selectionBounds.maxX - selectionBounds.minX}
                height={selectionBounds.maxY - selectionBounds.minY}
                fill="rgba(37, 99, 235, 0.04)"
                stroke="#2563eb"
                strokeWidth={1.8 / stageScale}
                dash={[7 / stageScale, 5 / stageScale]}
                cornerRadius={6 / stageScale}
                listening={false}
              />
              {selectionBounds.pointCount >= 2 && (
                <>
                  <Circle
                    x={selectionBounds.pivot.x}
                    y={selectionBounds.pivot.y}
                    radius={4.5 / stageScale}
                    fill="#ffffff"
                    stroke="#2563eb"
                    strokeWidth={1.8 / stageScale}
                    listening={false}
                  />
                  {(() => {
                    const handleX = (selectionBounds.minX + selectionBounds.maxX) / 2;
                    const stemLen = (40 * objScale) / stageScale;
                    const handleY = selectionBounds.minY - stemLen;
                    const handleR = (15 * objScale) / stageScale;
                    return (
                      <Group>
                        <Line
                          points={[handleX, selectionBounds.minY, handleX, handleY + handleR]}
                          stroke="#2563eb"
                          strokeWidth={1.8 / stageScale}
                          dash={[4 / stageScale, 3 / stageScale]}
                          listening={false}
                        />
                        <Group
                          x={handleX}
                          y={handleY}
                          onPointerDown={(e) => {
                            e.cancelBubble = true;
                            const stage = e.target.getStage();
                            const pos = stage?.getRelativePointerPosition();
                            if (pos) startGroupRotate(pos);
                          }}
                          onMouseEnter={(e) => {
                            const stage = e.target.getStage();
                            if (stage) stage.container().style.cursor = 'grab';
                          }}
                          onMouseLeave={(e) => {
                            const stage = e.target.getStage();
                            if (stage) stage.container().style.cursor = 'default';
                          }}
                        >
                          <Circle
                            radius={handleR * 1.45}
                            fill="transparent"
                          />
                          <Circle
                            radius={handleR}
                            fill="#2563eb"
                            stroke="#ffffff"
                            strokeWidth={2.5 / stageScale}
                            shadowColor="#0f172a"
                            shadowBlur={8}
                            shadowOpacity={0.28}
                          />
                          <Arc
                            innerRadius={handleR * 0.44}
                            outerRadius={handleR * 0.62}
                            angle={255}
                            rotation={-55}
                            fill="#ffffff"
                            listening={false}
                          />
                          <Line
                            points={[
                              handleR * 0.28, -handleR * 0.72,
                              handleR * 0.62, -handleR * 0.56,
                              handleR * 0.36, -handleR * 0.25,
                            ]}
                            stroke="#ffffff"
                            strokeWidth={1.9 / stageScale}
                            lineCap="round"
                            lineJoin="round"
                            listening={false}
                          />
                        </Group>
                        {activeRotateAngle !== null && (
                          <Group x={handleX + handleR + 8 / stageScale} y={handleY - 11 / stageScale} listening={false}>
                            <Rect
                              width={52 / stageScale}
                              height={22 / stageScale}
                              fill="#0f172a"
                              cornerRadius={6 / stageScale}
                              opacity={0.92}
                            />
                            <Text
                              text={`${activeRotateAngle > 0 ? '+' : ''}${activeRotateAngle}°`}
                              width={52 / stageScale}
                              height={22 / stageScale}
                              align="center"
                              verticalAlign="middle"
                              fontSize={11 / stageScale}
                              fontStyle="bold"
                              fill="#ffffff"
                            />
                          </Group>
                        )}
                      </Group>
                    );
                  })()}
                </>
              )}
            </Group>
          )}
        </Layer>
      </Stage>

      {modalType !== 'NONE' && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl w-[90%] max-w-[320px] overflow-hidden border border-slate-200 animate-in zoom-in-95 duration-200">
            <div className="bg-slate-50 border-b border-slate-200 px-5 py-4 flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">
                {modalType === 'LENGTH'
                  ? 'Longitud Fija'
                  : modalType === 'ANGLE'
                    ? 'Amplitud de Ángulo'
                    : modalType === 'ROTATE_GROUP'
                      ? 'Girar Figura'
                      : 'Radio del Círculo'}
              </h3>
            </div>
            <form onSubmit={handleMeasureSubmit} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{modalType === 'ANGLE' || modalType === 'ROTATE_GROUP' ? 'Grados (°)' : 'Medida (u)'}</label>
                <input ref={measureInputRef} type="number" step="any" value={measureValue} onChange={(e) => setMeasureValue(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-lg font-bold text-slate-800 focus:outline-none focus:border-blue-500 transition-all" />
              </div>
              
              {(modalType === 'ANGLE' || modalType === 'ROTATE_GROUP') && (
                <div className="flex gap-2">
                  <button type="button" onClick={() => setAngleDirection('CCW')} className={`flex-1 py-2 rounded-lg text-[10px] font-bold uppercase transition-all ${angleDirection === 'CCW' ? 'bg-blue-600 text-white shadow-md' : 'bg-slate-100 text-slate-500'}`}>Antihorario (↺)</button>
                  <button type="button" onClick={() => setAngleDirection('CW')} className={`flex-1 py-2 rounded-lg text-[10px] font-bold uppercase transition-all ${angleDirection === 'CW' ? 'bg-blue-600 text-white shadow-md' : 'bg-slate-100 text-slate-500'}`}>Horario (↻)</button>
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setModalType('NONE')} className="flex-1 bg-slate-100 text-slate-600 font-bold py-3 rounded-xl text-xs uppercase">Cancelar</button>
                <button type="submit" className="flex-1 bg-blue-600 text-white font-bold py-3 rounded-xl shadow-lg shadow-blue-500/30 text-xs uppercase">OK</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
