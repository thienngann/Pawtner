declare module '@vietmap/vietmap-gl-js/dist/vietmap-gl.js' {
  const library: Pick<typeof import('@vietmap/vietmap-gl-js'), 'Map' | 'Marker' | 'NavigationControl' | 'LngLatBounds'>
  export default library
}
