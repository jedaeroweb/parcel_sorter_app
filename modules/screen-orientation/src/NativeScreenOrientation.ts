import type {TurboModule} from 'react-native';
import {TurboModuleRegistry} from 'react-native';

export interface Spec extends TurboModule {
  lockLandscape(): void;
  unlock(): void;
}

export default TurboModuleRegistry.get<Spec>('ScreenOrientation');
