import NativeScreenOrientation from './NativeScreenOrientation';

/** 화면을 가로(좌/우)로 고정한다. 기기를 세로로 들고 있어도 가로로 돌아간다. */
export function lockLandscape(): void {
  NativeScreenOrientation?.lockLandscape();
}

/** 방향 고정을 푼다 (앱 설정에서 허용한 방향으로 다시 자유롭게 회전). */
export function unlockOrientation(): void {
  NativeScreenOrientation?.unlock();
}
