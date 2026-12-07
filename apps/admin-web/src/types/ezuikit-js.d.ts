declare module "ezuikit-js" {
  export class EZUIKitPlayer {
    constructor(options: Record<string, unknown>);
    stop?: () => void;
    destroy?: () => void;
    openSound?: () => void;
    closeSound?: () => void;
    capturePicture?: () => Promise<unknown> | unknown;
  }
}
