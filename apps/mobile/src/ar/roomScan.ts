import type { Json, NewRoomScan, RoomMeasurement, WallSize } from '@ar-interior/shared-types';

export type SurfaceKind = 'floor' | 'wall';

/** A plane ARCore/ARKit detected, reduced to what the scan and the materials need. */
export interface DetectedPlane {
  anchorId: string;
  kind: SurfaceKind;
  /** Height of the plane in world space, used to tell the floor from tables. */
  worldY: number;
  /** Boundary in the plane's local X-Z coordinates, when the platform reports it. */
  outline: readonly (readonly [number, number])[];
  width: number;
  height: number;
  areaSqm: number;
}

/** Subset of Viro's anchor map; kept local so this module has no native import. */
export interface PlaneAnchor {
  anchorId: string;
  type: string;
  position: readonly [number, number, number];
  width?: number;
  height?: number;
  alignment?: string;
  classification?: string;
  vertices?: readonly (readonly [number, number, number])[];
}

/** Horizontal surfaces higher than this above the lowest one are furniture, not floor. */
const FLOOR_TOLERANCE_M = 0.25;
const NON_FLOOR = new Set(['Table', 'Seat', 'Ceiling']);
const NON_WALL = new Set(['Door', 'Window']);

const shoelaceArea = (outline: readonly (readonly [number, number])[]): number => {
  let twiceArea = 0;
  for (let index = 0; index < outline.length; index += 1) {
    const [x1, z1] = outline[index];
    const [x2, z2] = outline[(index + 1) % outline.length];
    twiceArea += x1 * z2 - x2 * z1;
  }
  return Math.abs(twiceArea) / 2;
};

export const planeFromAnchor = (anchor: PlaneAnchor): DetectedPlane | null => {
  if (anchor.type !== 'plane' || anchor.alignment === undefined) {
    return null;
  }
  const classification = anchor.classification ?? 'None';
  let kind: SurfaceKind;
  if (anchor.alignment === 'Vertical') {
    if (NON_WALL.has(classification)) {
      return null;
    }
    kind = 'wall';
  } else if (anchor.alignment === 'Horizontal' || anchor.alignment === 'HorizontalUpward') {
    if (NON_FLOOR.has(classification)) {
      return null;
    }
    kind = 'floor';
  } else {
    return null;
  }

  const width = anchor.width ?? 0;
  const height = anchor.height ?? 0;
  const outline =
    anchor.vertices !== undefined && anchor.vertices.length >= 3
      ? anchor.vertices.map(([x, , z]) => [x, z] as const)
      : [];
  const areaSqm = outline.length >= 3 ? shoelaceArea(outline) : width * height;

  return { anchorId: anchor.anchorId, kind, worldY: anchor.position[1], outline, width, height, areaSqm };
};

/** Drops raised horizontal planes (tables, beds) so only the lowest level counts as floor. */
export const floorAndWalls = (planes: readonly DetectedPlane[]): DetectedPlane[] => {
  const floors = planes.filter((plane) => plane.kind === 'floor');
  const lowest = Math.min(...floors.map((plane) => plane.worldY));
  return planes.filter(
    (plane) => plane.kind === 'wall' || plane.worldY <= lowest + FLOOR_TOLERANCE_M,
  );
};

export interface ScanSummary {
  areaSqm: number;
  wallAreaSqm: number;
  floorPlanes: number;
  wallPlanes: number;
}

/** Width and height of one surface, as shown for the kind being priced. */
export interface SurfaceSize {
  width: number;
  height: number;
  areaSqm: number;
}

/** The biggest counted plane of `kind`, which is the one the user is most likely looking at. */
export const focusPlane = (planes: readonly DetectedPlane[], kind: SurfaceKind): DetectedPlane | null =>
  floorAndWalls(planes)
    .filter((plane) => plane.kind === kind)
    .reduce<DetectedPlane | null>(
      (largest, plane) => (largest === null || plane.areaSqm > largest.areaSqm ? plane : largest),
      null,
    );

/** The floor's width × length, or the largest wall's width × height, from a video measurement. */
export const focusSizeFromMeasurement = (
  measurement: RoomMeasurement,
  kind: SurfaceKind,
): SurfaceSize | null => {
  if (kind === 'floor') {
    const { floor } = measurement;
    return { width: floor.width_m, height: floor.length_m, areaSqm: floor.area_sqm };
  }
  const wall = measurement.walls.reduce<WallSize | null>(
    (largest, next) => (largest === null || next.area_sqm > largest.area_sqm ? next : largest),
    null,
  );
  return wall === null ? null : { width: wall.width_m, height: wall.height_m, areaSqm: wall.area_sqm };
};

const roundTenth = (value: number): number => Math.round(value * 10) / 10;

export const summarizeScan = (planes: readonly DetectedPlane[]): ScanSummary => {
  const counted = floorAndWalls(planes);
  const floors = counted.filter((plane) => plane.kind === 'floor');
  const walls = counted.filter((plane) => plane.kind === 'wall');
  const sum = (items: readonly DetectedPlane[]) => items.reduce((total, plane) => total + plane.areaSqm, 0);
  return {
    areaSqm: roundTenth(sum(floors)),
    wallAreaSqm: roundTenth(sum(walls)),
    floorPlanes: floors.length,
    wallPlanes: walls.length,
  };
};

export const buildRoomScan = (
  roomName: string,
  planes: readonly DetectedPlane[],
  platform: string,
): NewRoomScan => {
  const summary = summarizeScan(planes);
  const planeData: Json[] = floorAndWalls(planes).map((plane) => ({
    anchor_id: plane.anchorId,
    kind: plane.kind,
    area_sqm: roundTenth(plane.areaSqm),
    width_m: roundTenth(plane.width),
    height_m: roundTenth(plane.height),
  }));
  return {
    room_name: roomName,
    area_sqm: summary.areaSqm,
    wall_area_sqm: summary.wallAreaSqm,
    scan_data: { platform, planes: planeData },
  };
};

/** A room the AI worker measured from video, in the same shape as a plane scan. */
export const buildMeasuredRoomScan = (roomName: string, measurement: RoomMeasurement): NewRoomScan => {
  const { floor } = measurement;
  const walls: Json[] = measurement.walls.map((wall) => ({
    width_m: roundTenth(wall.width_m),
    height_m: roundTenth(wall.height_m),
    area_sqm: roundTenth(wall.area_sqm),
  }));
  return {
    room_name: roomName,
    area_sqm: roundTenth(floor.area_sqm),
    wall_area_sqm: roundTenth(measurement.wall_area_sqm),
    scan_data: {
      platform: 'video-ai',
      floor: {
        width_m: roundTenth(floor.width_m),
        length_m: roundTenth(floor.length_m),
        area_sqm: roundTenth(floor.area_sqm),
      },
      walls,
      ceiling_height_m: roundTenth(measurement.ceiling_height_m),
    },
  };
};
