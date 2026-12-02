/** Identify each provider while keeping the project contact URL consistent. */
export function providerUserAgent(name) {
  return `gis-intelligence-simulator-${name}-proxy/1.0 (+https://github.com/Hathi-Labs/GIS-Intelligence-Simulator)`;
}
