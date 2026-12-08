// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
import { registerRootComponent } from 'expo';

// Must be imported before the app renders: defines the background location task at module scope.
import './src/tracking';
import './src/autostart';
import App from './App';

registerRootComponent(App);
