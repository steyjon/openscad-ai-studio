// Portions of this file are Copyright 2021 Google LLC, and licensed under GPL2+. See COPYING.

import React, { CSSProperties, useContext, useRef } from 'react';
import { ModelContext } from './contexts.ts';
import * as monaco from 'monaco-editor';
import { Button } from 'primereact/button';
import { ProgressBar } from 'primereact/progressbar';
import { Badge } from 'primereact/badge';
import { Toast } from 'primereact/toast';
import HelpMenu from './HelpMenu.tsx';
import ExportButton from './ExportButton.tsx';
import SettingsMenu from './SettingsMenu.tsx';
import MultimaterialColorsDialog from './MultimaterialColorsDialog.tsx';


export default function Footer({style}: {style?: CSSProperties}) {
  const model = useContext(ModelContext);
  if (!model) throw new Error('No model');
  const state = model.state;
  
  const toast = useRef<Toast>(null);

  const severityByMarkerSeverity = new Map<monaco.MarkerSeverity, 'danger' | 'warning' | 'info'>([
    [monaco.MarkerSeverity.Error, 'danger'],
    [monaco.MarkerSeverity.Warning, 'warning'],
    [monaco.MarkerSeverity.Info, 'info'],
  ]);
  const markers = state.lastCheckerRun?.markers ?? [];
  const getBadge = (s: monaco.MarkerSeverity) => {
    const count = markers.filter(m => m.severity == s).length;
    const sev = s == monaco.MarkerSeverity.Error ? 'danger'
      : s == monaco.MarkerSeverity.Warning ? 'warning'
      : s == monaco.MarkerSeverity.Info ? 'info'
      : 'success';
    return <>{count > 0 && <Badge value={count} severity={severityByMarkerSeverity.get(s)}></Badge>}</>;
  };


  const maxMarkerSeverity = markers.length == 0 ? undefined : markers.map(m => m.severity).reduce((a, b) => Math.max(a, b));
  const isProcessing = state.rendering || state.previewing || state.checkingSyntax || state.exporting;
  
  return <>
    {isProcessing && (
      <ProgressBar 
        mode="indeterminate"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: '36px',
          height: '2px',
          borderRadius: 0,
        }}
      />
    )}
      
    <footer className="app-footer" style={style}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        {state.output && !state.output.isPreview
          ? (
              <ExportButton />
          ) : state.previewing ? (
            <Button
              icon="pi pi-bolt"
              disabled
              className="p-button-sm p-button-text"
              label="Previewing..."
              />
          ) : state.output && state.output.isPreview ? (
              <Button
                icon="pi pi-bolt"
                onClick={() => model.render({isPreview: false, now: true})}
                className="p-button-sm"
                disabled={state.rendering}
                label={state.rendering ? 'Rendering...' : 'Render'}
                />
          ) : undefined
        }
        <MultimaterialColorsDialog />
        
        {(state.lastCheckerRun || state.output) &&
          <Button type="button"
              severity={maxMarkerSeverity && severityByMarkerSeverity.get(maxMarkerSeverity)}
              icon="pi pi-align-left"
              text={!state.view.logs}
              onClick={() => model.logsVisible = !state.view.logs}
              className={`p-button-sm ${maxMarkerSeverity ? `p-button-${severityByMarkerSeverity.get(maxMarkerSeverity) ?? 'success'}` : ''}`}
              >
            {getBadge(monaco.MarkerSeverity.Error)}
            {getBadge(monaco.MarkerSeverity.Warning)}
            {getBadge(monaco.MarkerSeverity.Info)}
          </Button>}

        {state.output && (
          <span style={{ color: 'var(--text-color-muted)', marginLeft: '0.5rem' }}>
            {state.output.formattedElapsedMillis} • {state.output.formattedOutFileSize}
          </span>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <span style={{ color: 'var(--text-color-muted)' }}>
          F5: Preview • F6: Render • F7: Export
        </span>
        <SettingsMenu />
        <HelpMenu />
      </div>

      <Toast ref={toast} />
    </footer>
  </>
}
