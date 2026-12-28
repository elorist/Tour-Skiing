// Local equirectangular projection shared by the terrain renderer and map labels.
export const MAP_KM = 80;

export function mapSpan(lat) {
  const height = MAP_KM / 111.2;
  return { height, width: height / Math.cos(lat * Math.PI / 180) };
}

export function mapPoint(map, lat, lon) {
  const { width, height } = mapSpan(map.lat);
  return { x: .5 + (lon - map.lon) / width, y: .5 - (lat - map.lat) / height };
}
