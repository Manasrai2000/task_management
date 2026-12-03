'use client';

import * as React from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { useTheme } from '@/providers/theme-provider';

export function CapacitorBridge() {
  const { resolvedTheme } = useTheme();

  React.useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const isDark = resolvedTheme === 'dark';
    StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light }).catch(() => {});
    if (Capacitor.getPlatform() === 'android') {
      StatusBar.setBackgroundColor({ color: isDark ? '#111827' : '#ffffff' }).catch(() => {});
    }
  }, [resolvedTheme]);

  React.useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    SplashScreen.hide().catch(() => {});

    let removeListener: (() => void) | undefined;
    void CapApp.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack && window.history.length > 1) {
        window.history.back();
      } else {
        void CapApp.exitApp();
      }
    }).then((handle) => {
      removeListener = () => {
        void handle.remove();
      };
    });

    return () => {
      removeListener?.();
    };
  }, []);

  return null;
}
