declare module '*.wav' {
  const asset: number | string | { uri: string };
  export default asset;
}
