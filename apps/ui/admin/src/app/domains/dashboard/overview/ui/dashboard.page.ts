import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'ubfb-admin-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>Welcome, admin</h1>
    </main>
  `,
})
export class DashboardPage {}
