// Portions of this file are Copyright 2021 Google LLC, and licensed under GPL2+. See COPYING.

import React, { CSSProperties, useContext, useRef, useState } from 'react';
import Editor, { loader, Monaco } from '@monaco-editor/react';
import openscadEditorOptions from '../language/openscad-editor-options.ts';
import * as monaco from 'monaco-editor';
import { InputTextarea } from 'primereact/inputtextarea';
import { Button } from 'primereact/button';
import { MenuItem } from 'primereact/menuitem';
import { Menu } from 'primereact/menu';
import { buildUrlForStateParams } from '../state/fragment-state.ts';
import { getBlankProjectState, defaultSourcePath } from '../state/initial-state.ts';
import { ModelContext, FSContext } from './contexts.ts';

// const isMonacoSupported = false;
const isMonacoSupported = (() => {
  const ua = window.navigator.userAgent;
  const iosWk = ua.match(/iPad|iPhone/i) && ua.match(/WebKit/i);
  const android = ua.match(/Android/i);
  return !(iosWk || android);
})();

let monacoInstance: Monaco | null = null;
if (isMonacoSupported) {
  loader.init().then(mi => monacoInstance = mi);
}

export default function EditorPanel({className, style}: {className?: string, style?: CSSProperties}) {

  const model = useContext(ModelContext);
  if (!model) throw new Error('No model');

  const menu = useRef<Menu>(null);

  const state = model.state;

  const [editor, setEditor] = useState(null as monaco.editor.IStandaloneCodeEditor | null)

  if (editor) {
    const checkerRun = state.lastCheckerRun;
    const editorModel = editor.getModel();
    if (editorModel) {
      if (checkerRun && monacoInstance) {
        monacoInstance.editor.setModelMarkers(editorModel, 'openscad', checkerRun.markers);
      }
    }
  }

  const onMount = (editor: monaco.editor.IStandaloneCodeEditor) => {
    editor.addAction({
      id: "openscad-render",
      label: "Render OpenSCAD",
      run: () => model.render({isPreview: false, now: true})
    });
    editor.addAction({
      id: "openscad-preview",
      label: "Preview OpenSCAD",
      run: () => model.render({isPreview: true, now: true})
    });
    editor.addAction({
      id: "openscad-save-do-nothing",
      label: "Save (disabled)",
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS],
      run: () => {}
    });
    editor.addAction({
      id: "openscad-save-project",
      label: "Save OpenSCAD project",
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyS],
      run: () => model.saveProject()
    });
    setEditor(editor)
  }

  const fileName = state.params.activePath.split('/').pop() || 'playground.scad';

  return (
    <div className={`${className ?? ''}`} style={{
      display: 'flex',
      flexDirection: 'column',
      background: 'var(--surface-ground)',
      ...(style ?? {})
    }}>
      {/* Editor Header */}
      <div className="panel-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <i className="pi pi-file" style={{ fontSize: '0.875rem', color: 'var(--text-color-secondary)' }} />
          <span className="panel-header-title">{fileName}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
          <Menu model={[
            {
              label: "New project",
              icon: 'pi pi-plus-circle',
              command: () => window.open(buildUrlForStateParams(getBlankProjectState()), '_blank'),
              target: '_blank',
            },
            {
              separator: true
            },
            {
              label: 'Select All',
              icon: 'pi pi-check-square',
              command: () => editor?.trigger(state.params.activePath, 'editor.action.selectAll', null),
            },
            {
              label: 'Find',
              icon: 'pi pi-search',
              command: () => editor?.trigger(state.params.activePath, 'actions.find', null),
            },
            {
              separator: true
            },
            {
              label: 'Download',
              icon: 'pi pi-download',
              command: () => model.saveProject(),
            },
          ] as MenuItem[]} popup ref={menu} />
          <Button 
            icon="pi pi-eraser"
            className="p-button-text p-button-sm"
            onClick={() => model.source = ''}
            style={{ width: '28px', height: '28px' }}
            tooltip="Clear editor"
            tooltipOptions={{ position: 'bottom' }}
          />
          <Button 
            icon="pi pi-ellipsis-v" 
            className="p-button-text p-button-sm" 
            onClick={(e) => menu.current && menu.current.toggle(e)} 
            style={{ width: '28px', height: '28px' }}
          />
        </div>
      </div>

      {/* Editor Content */}
      <div style={{
        position: 'relative',
        flex: 1,
        minHeight: 0,
      }}>
        {isMonacoSupported && (
          <Editor
            className="openscad-editor absolute-fill"
            defaultLanguage="openscad"
            path={state.params.activePath}
            value={model.source}
            onChange={s => model.source = s ?? ''}
            onMount={onMount}
            theme="vs-dark"
            options={{
              ...openscadEditorOptions,
              fontSize: 14,
              lineNumbers: 'on',
              minimap: { enabled: false },
              scrollbar: {
                vertical: 'auto',
                horizontal: 'auto',
                verticalScrollbarSize: 8,
                horizontalScrollbarSize: 8,
              },
              padding: { top: 12, bottom: 12 },
            }}
          />
        )}
        {!isMonacoSupported && (
          <InputTextarea 
            className="openscad-editor absolute-fill"
            value={model.source}
            onChange={s => model.source = s.target.value ?? ''}  
          />
        )}
      </div>

      {/* Logs Panel */}
      {state.view.logs && (
        <div style={{
          borderTop: '1px solid var(--surface-border)',
          background: 'var(--surface-card)',
          overflowY: 'auto',
          maxHeight: '200px',
          padding: '0.5rem',
        }}>
          {(state.currentRunLogs ?? []).map(([type, text], i) => (
            <pre key={i} style={{
              margin: '0.25rem 0',
              fontSize: '0.75rem',
              color: type === 'stderr' ? 'var(--danger-color)' : 'var(--text-color-secondary)',
              fontFamily: 'var(--font-mono)',
            }}>{text}</pre>
          ))}
        </div>
      )}
    </div>
  )
}
