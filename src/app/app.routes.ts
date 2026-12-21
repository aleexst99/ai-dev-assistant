import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/chat/chat.component').then(m => m.ChatComponent)
  },
  {
    path: 'config',
    loadComponent: () =>
      import('./features/config/config.component').then(m => m.ConfigComponent)
  },
  {
    path: 'tools',
    loadComponent: () =>
      import('./features/tools/tools.component').then(m => m.ToolsComponent)
  }
];