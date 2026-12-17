import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'ubfb-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <h1>Hello from Home!</h1>
    </section>
  `,
})
export class HomeComponent {}
