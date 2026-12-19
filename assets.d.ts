// Local audio/image assets bundled by Metro (require returns an asset id).
declare function require(path: string): number;
declare module '*.wav' { const asset: number; export default asset; }
declare module '*.png' { const asset: number; export default asset; }
