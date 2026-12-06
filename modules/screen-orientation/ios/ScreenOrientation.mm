#import "ScreenOrientation.h"

#import <UIKit/UIKit.h>

/*
 * 앱의 허용 방향은 AppDelegate의 `orientationMask` 프로퍼티가 결정한다
 * (application:supportedInterfaceOrientationsForWindow: 에서 반환).
 * 여기서는 그 값을 바꾸고, 씬에 회전을 요청한다.
 */
static void ApplyOrientationMask(UIInterfaceOrientationMask mask)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    id<UIApplicationDelegate> appDelegate = UIApplication.sharedApplication.delegate;
    if ([(NSObject *)appDelegate respondsToSelector:NSSelectorFromString(@"setOrientationMask:")]) {
      [(NSObject *)appDelegate setValue:@(mask) forKey:@"orientationMask"];
    }

    for (UIScene *scene in UIApplication.sharedApplication.connectedScenes) {
      if (![scene isKindOfClass:[UIWindowScene class]]) {
        continue;
      }
      UIWindowScene *windowScene = (UIWindowScene *)scene;

      if (@available(iOS 16.0, *)) {
        for (UIWindow *window in windowScene.windows) {
          [window.rootViewController setNeedsUpdateOfSupportedInterfaceOrientations];
        }
        UIWindowSceneGeometryPreferencesIOS *prefs =
            [[UIWindowSceneGeometryPreferencesIOS alloc] initWithInterfaceOrientations:mask];
        [windowScene requestGeometryUpdateWithPreferences:prefs
                                             errorHandler:^(NSError *error) {
                                               NSLog(@"[ScreenOrientation] geometry update failed: %@", error);
                                             }];
      } else if (mask == UIInterfaceOrientationMaskLandscape) {
        [[UIDevice currentDevice] setValue:@(UIInterfaceOrientationLandscapeRight) forKey:@"orientation"];
        [UIViewController attemptRotationToDeviceOrientation];
      } else {
        [UIViewController attemptRotationToDeviceOrientation];
      }
    }
  });
}

@implementation ScreenOrientation

RCT_EXPORT_MODULE()

- (void)lockLandscape
{
  ApplyOrientationMask(UIInterfaceOrientationMaskLandscape);
}

- (void)unlock
{
  ApplyOrientationMask(UIInterfaceOrientationMaskAll);
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeScreenOrientationSpecJSI>(params);
}

@end
