
export type Tool = 
  | 'MOVE' 
  | 'SELECT'
  | 'POINT' 
  | 'MIDPOINT'
  | 'SEGMENT' 
  | 'SEGMENT_FIXED' 
  | 'LINE'
  | 'RAY'
  | 'PARALLEL' 
  | 'PERPENDICULAR'
  | 'CIRCLE_TWO_POINTS' 
  | 'CIRCLE_FIXED_RADIUS'
  | 'POLYGON' 
  | 'ANGLE' 
  | 'ANGLE_FIXED' 
  | 'DISTANCE'
  | 'INTERSECT'
  | 'VISIBILITY'
  | 'DELETE';

export interface GeoPoint {
  id: string;
  x: number;
  y: number;
  label: string;
  parentId1?: string;
  parentId2?: string;
  parentIndex?: number;
  pointType?: 'INTERSECT' | 'MIDPOINT';
  color?: string;
  hidden?: boolean;
  fixedRefPointId?: string; 
  fixedDistance?: number;    
  rotateCenterId?: string;   
  rotateSourceId?: string;   
  rotateAngle?: number;      
}

export interface GeoSegment {
  id: string;
  p1Id: string;
  p2Id: string;
  length?: number;
  color?: string;
  hidden?: boolean;
  labelOffset?: { x: number, y: number };
}

export interface GeoDistance {
  id: string;
  p1Id: string;
  p2Id: string;
  color?: string;
  hidden?: boolean;
  labelOffset?: { x: number, y: number };
}

export interface GeoLine {
  id: string;
  p1Id: string;
  p2Id?: string;
  refId?: string;
  type: 'INFINITE' | 'PARALLEL' | 'PERPENDICULAR' | 'RAY';
  color?: string;
  hidden?: boolean;
}

export interface GeoCircle {
  id: string;
  centerId: string;
  edgeId?: string; 
  radius?: number; 
  color?: string;
  hidden?: boolean;
}

export interface GeoPolygon {
  id: string;
  pointIds: string[];
  color?: string;
  hidden?: boolean;
}

export interface GeoAngle {
  id: string;
  p1Id: string;
  vertexId: string;
  p2Id: string;
  degrees: number;
  isFixed: boolean;
  direction?: 'CCW' | 'CW';
  color?: string;
  hidden?: boolean;
  labelOffset?: { x: number, y: number };
}

export interface HistoryState {
  points: GeoPoint[];
  segments: GeoSegment[];
  lines: GeoLine[];
  circles: GeoCircle[];
  polygons: GeoPolygon[];
  angles: GeoAngle[];
  distances: GeoDistance[];
}
