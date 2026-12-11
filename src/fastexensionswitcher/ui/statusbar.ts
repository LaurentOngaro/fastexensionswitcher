import * as vscode from 'vscode';
import type { ExtensionSwitcherService } from '../service';

/**
 * Status bar entry showing how many managed extensions are currently loaded.
 *
 * The entry is a shortcut to the switcher: clicking it opens the Quick Pick.
 */
export class StatusBarController implements vscode.Disposable {
  private readonly item: vscode.StatusBarItem;

  constructor(private readonly service: ExtensionSwitcherService) {
    this.item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    this.item.command = 'fastExtensionSwitcher.open';
    this.item.name = 'Fast Extension Switcher';
  }

  /** Refreshes the text, the tooltip and the visibility of the entry. */
  refresh(visible: boolean): void {
    if (!visible) {
      this.item.hide();
      return;
    }
    const snapshot = this.service.getSnapshot();
    const total = snapshot.targets.length;
    const active = snapshot.targets.filter((status) => status.runtimeActive).length;
    const pending = snapshot.hasPendingChanges;

    this.item.text = pending ? `$(sync~spin) FES ${active}/${total}` : `$(extensions) FES ${active}/${total}`;
    this.item.tooltip = pending
      ? `Fast Extension Switcher - ${active}/${total} managed extensions loaded, a restart is required to apply the pending changes`
      : `Fast Extension Switcher - ${active}/${total} managed extensions loaded`;
    this.item.backgroundColor = pending ? new vscode.ThemeColor('statusBarItem.warningBackground') : undefined;
    this.item.show();
  }

  dispose(): void {
    this.item.dispose();
  }
}
