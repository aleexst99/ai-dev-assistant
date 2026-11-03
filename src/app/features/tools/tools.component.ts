import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { McpClientService } from '../../core/services/mcp-client.service';
import { DatePipe, JsonPipe } from '@angular/common';

@Component({
  selector: 'app-tools',
  standalone: true,
  imports: [CommonModule, DatePipe, JsonPipe],
  templateUrl: './tools.component.html',
  styleUrl: './tools.component.scss'
})
export class ToolsComponent {
  mcpClient = inject(McpClientService);

  getStatusClass(status: string): string {
    const map: Record<string, string> = {
      running: 'execution-item--running',
      done:    'execution-item--done',
      error:   'execution-item--error'
    };
    return `execution-item ${map[status] ?? 'execution-item--idle'}`;
  }
}