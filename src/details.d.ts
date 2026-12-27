declare module 'virtual:entity-details' {
  const loaders: Record<string, () => Promise<{ default: import('./data/details').EntityDetails }>>;
  export default loaders;
}
