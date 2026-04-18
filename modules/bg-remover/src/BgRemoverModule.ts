import { NativeModule, requireNativeModule } from 'expo';

import type { BgRemoverModuleEvents } from './BgRemover.types';

declare class BgRemoverModule extends NativeModule<BgRemoverModuleEvents> {
  removeBackground(uri: string): Promise<string>;
  isSupported(): Promise<boolean>;
}

export default requireNativeModule<BgRemoverModule>('BgRemover');
