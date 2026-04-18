// Web stub — Vision is iOS-only.
export default {
  async removeBackground(_uri: string): Promise<string> {
    throw new Error('BgRemover is not supported on web');
  },
  async isSupported(): Promise<boolean> {
    return false;
  },
};
