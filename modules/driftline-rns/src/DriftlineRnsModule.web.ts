import { registerWebModule, NativeModule } from 'expo';

// DriftlineRnsModule is not available on the web platform.
class DriftlineRnsModule extends NativeModule<{}> {}

export default registerWebModule(DriftlineRnsModule, 'DriftlineRnsModule');
