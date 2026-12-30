
import { GeoPoint } from '../types';

export const getDistance = (p1: {x: number, y: number}, p2: {x: number, y: number}): number => {
  return Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
};

export const calculateAngleBetweenThreePoints = (p1: {x: number, y: number}, vertex: {x: number, y: number}, p2: {x: number, y: number}) => {
  const ang1 = Math.atan2(p1.y - vertex.y, p1.x - vertex.x);
  const ang2 = Math.atan2(p2.y - vertex.y, p2.x - vertex.x);
  let diff = (ang2 - ang1) * (180 / Math.PI);
  if (diff < 0) diff += 360;
  return parseFloat(diff.toFixed(1));
};

export const rotatePoint = (center: {x: number, y: number}, point: {x: number, y: number}, degrees: number) => {
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  return {
    x: center.x + (dx * cos - dy * sin),
    y: center.y + (dx * sin + dy * cos)
  };
};

export const generateId = () => Math.random().toString(36).substr(2, 9);

export const getLabel = (index: number) => {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const quotient = Math.floor(index / alphabet.length);
  const remainder = index % alphabet.length;
  let label = alphabet[remainder];
  if (quotient > 0) label += quotient;
  return label;
};

// Proyección con restricciones (type: 'line' | 'segment' | 'ray')
export const getPointProjectionOnLinearObject = (
  p: {x: number, y: number}, 
  p1: {x: number, y: number}, 
  p2: {x: number, y: number}, 
  type: 'line' | 'segment' | 'ray'
) => {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const denom = dx * dx + dy * dy;
  if (denom === 0) return p1;
  
  let t = ((p.x - p1.x) * dx + (p.y - p1.y) * dy) / denom;
  
  if (type === 'segment') t = Math.max(0, Math.min(1, t));
  else if (type === 'ray') t = Math.max(0, t);
  
  return {
    x: p1.x + t * dx,
    y: p1.y + t * dy
  };
};

export const getPointProjectionOnCircle = (p: {x: number, y: number}, center: {x: number, y: number}, radius: number) => {
  const dx = p.x - center.x;
  const dy = p.y - center.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist === 0) return { x: center.x + radius, y: center.y };
  return {
    x: center.x + (dx / dist) * radius,
    y: center.y + (dy / dist) * radius
  };
};

export const findLineLineIntersection = (p1: {x: number, y: number}, p2: {x: number, y: number}, p3: {x: number, y: number}, p4: {x: number, y: number}): {x: number, y: number}[] => {
  const x1 = p1.x, y1 = p1.y, x2 = p2.x, y2 = p2.y;
  const x3 = p3.x, y3 = p3.y, x4 = p4.x, y4 = p4.y;
  const denom = (y4 - y3) * (x2 - x1) - (x4 - x3) * (y2 - y1);
  if (Math.abs(denom) < 0.000001) return [];
  const ua = ((x4 - x3) * (y1 - y3) - (y4 - y3) * (x1 - x3)) / denom;
  return [{ x: x1 + ua * (x2 - x1), y: y1 + ua * (y2 - y1) }];
};

export const findLineCircleIntersections = (p1: {x: number, y: number}, p2: {x: number, y: number}, center: {x: number, y: number}, radius: number): {x: number, y: number}[] => {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const fx = p1.x - center.x;
  const fy = p1.y - center.y;
  const a = dx * dx + dy * dy;
  const b = 2 * (fx * dx + fy * dy);
  const c = (fx * fx + fy * fy) - radius * radius;
  let discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return [];
  discriminant = Math.sqrt(discriminant);
  const t1 = (-b - discriminant) / (2 * a);
  const t2 = (-b + discriminant) / (2 * a);
  const results = [{ x: p1.x + t1 * dx, y: p1.y + t1 * dy }];
  if (discriminant > 0.0001) results.push({ x: p1.x + t2 * dx, y: p1.y + t2 * dy });
  return results;
};

export const findCircleCircleIntersections = (c1: {x: number, y: number}, r1: number, c2: {x: number, y: number}, r2: number): {x: number, y: number}[] => {
  const d = getDistance(c1, c2);
  if (d > r1 + r2 || d < Math.abs(r1 - r2) || d === 0) return [];
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const x2 = c1.x + a * (c2.x - c1.x) / d;
  const y2 = c1.y + a * (c2.y - c1.y) / d;
  const results = [{ x: x2 + h * (c2.y - c1.y) / d, y: y2 - h * (c2.x - c1.x) / d }];
  if (h > 0.0001) results.push({ x: x2 - h * (c2.y - c1.y) / d, y: y2 + h * (c2.x - c1.x) / d });
  return results;
};

export const getProjectedPoint = (p: {x: number, y: number}, l1: {x: number, y: number}, l2: {x: number, y: number}, perpendicular = false) => {
  const dx = l2.x - l1.x;
  const dy = l2.y - l1.y;
  if (dx === 0 && dy === 0) return p;
  if (!perpendicular) return { x: p.x + dx, y: p.y + dy };
  return { x: p.x - dy, y: p.y + dx };
};

export type GeomShape =
  | { type: 'line' | 'segment' | 'ray'; p1: { x: number; y: number }; p2: { x: number; y: number } }
  | { type: 'circle'; center: { x: number; y: number }; radius: number }
  | { type: 'polygon'; verts: { x: number; y: number }[] };

const isPointWithinLinearBounds = (
  pt: { x: number; y: number },
  g: { type: 'line' | 'segment' | 'ray'; p1: { x: number; y: number }; p2: { x: number; y: number } },
  eps = 1e-4
): boolean => {
  if (g.type === 'line') return true;
  const dx = g.p2.x - g.p1.x;
  const dy = g.p2.y - g.p1.y;
  const denom = dx * dx + dy * dy;
  if (denom < 1e-12) return false;
  const t = ((pt.x - g.p1.x) * dx + (pt.y - g.p1.y) * dy) / denom;
  if (g.type === 'ray') return t >= -eps;
  return t >= -eps && t <= 1 + eps;
};

const deduplicatePoints = (pts: { x: number; y: number }[], tolerance = 0.5): { x: number; y: number }[] => {
  const result: { x: number; y: number }[] = [];
  for (const pt of pts) {
    if (!result.some(existing => getDistance(existing, pt) <= tolerance)) {
      result.push(pt);
    }
  }
  return result;
};

export const computeGeometryIntersections = (g1: GeomShape, g2: GeomShape): { x: number; y: number }[] => {
  if (g1.type === 'polygon') {
    const all: { x: number; y: number }[] = [];
    for (let i = 0; i < g1.verts.length; i++) {
      const edge: GeomShape = {
        type: 'segment',
        p1: g1.verts[i],
        p2: g1.verts[(i + 1) % g1.verts.length],
      };
      all.push(...computeGeometryIntersections(edge, g2));
    }
    return deduplicatePoints(all);
  }
  if (g2.type === 'polygon') {
    const all: { x: number; y: number }[] = [];
    for (let i = 0; i < g2.verts.length; i++) {
      const edge: GeomShape = {
        type: 'segment',
        p1: g2.verts[i],
        p2: g2.verts[(i + 1) % g2.verts.length],
      };
      all.push(...computeGeometryIntersections(g1, edge));
    }
    return deduplicatePoints(all);
  }
  if (g1.type === 'circle' && g2.type === 'circle') {
    return deduplicatePoints(findCircleCircleIntersections(g1.center, g1.radius, g2.center, g2.radius));
  }
  if (g1.type !== 'circle' && g2.type === 'circle') {
    return deduplicatePoints(
      findLineCircleIntersections(g1.p1, g1.p2, g2.center, g2.radius).filter(pt =>
        isPointWithinLinearBounds(pt, g1)
      )
    );
  }
  if (g1.type === 'circle' && g2.type !== 'circle') {
    return deduplicatePoints(
      findLineCircleIntersections(g2.p1, g2.p2, g1.center, g1.radius).filter(pt =>
        isPointWithinLinearBounds(pt, g2)
      )
    );
  }
  if (g1.type === 'circle' || g2.type === 'circle') {
    return [];
  }
  return deduplicatePoints(
    findLineLineIntersection(g1.p1, g1.p2, g2.p1, g2.p2).filter(
      pt => isPointWithinLinearBounds(pt, g1) && isPointWithinLinearBounds(pt, g2)
    )
  );
};

