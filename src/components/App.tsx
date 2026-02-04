// Portions of this file are Copyright 2021 Google LLC, and licensed under GPL2+. See COPYING.

import React, { CSSProperties, useEffect, useState } from 'react';
import {MultiLayoutComponentId, State, StatePersister} from '../state/app-state'
import { Model } from '../state/model';
import EditorPanel from './EditorPanel';
import ViewerPanel from './ViewerPanel';
import Footer from './Footer';
import { ModelContext, FSContext } from './contexts';
import { ConfirmDialog } from 'primereact/confirmdialog';
import CustomizerPanel from './CustomizerPanel';
import AIChatPanel from './AIChatPanel';


export function App({initialState, statePersister, fs}: {initialState: State, statePersister: StatePersister, fs: FS}) {
  const [state, setState] = useState(initialState);
  const [showAIPanel, setShowAIPanel] = useState(true);
  
  const model = new Model(fs, state, setState, statePersister);
  useEffect(() => model.init());

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'F5') {
        event.preventDefault();
        model.render({isPreview: true, now: true})
      } else if (event.key === 'F6') {
        event.preventDefault();
        model.render({isPreview: false, now: true})
      } else if (event.key === 'F7') {
        event.preventDefault();
        model.export();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const zIndexOfPanelsDependingOnFocus = {
    editor: {
      editor: 3,
      viewer: 1,
      customizer: 0,
    },
    viewer: {
      editor: 2,
      viewer: 3,
      customizer: 1,
    },
    customizer: {
      editor: 0,
      viewer: 1,
      customizer: 3,
    }
  }

  const layout = state.view.layout
  const mode = state.view.layout.mode;
  function getPanelStyle(id: MultiLayoutComponentId): CSSProperties {
    if (layout.mode === 'multi') {
      const itemCount = (layout.editor ? 1 : 0) + (layout.viewer ? 1 : 0) + (layout.customizer ? 1 : 0)
      return {
        flex: 1,
        maxWidth: Math.floor(100/itemCount) + '%',
        display: (state.view.layout as any)[id] ? 'flex' : 'none'
      }
    } else {
      return {
        flex: 1,
        zIndex: Number((zIndexOfPanelsDependingOnFocus as any)[id][layout.focus]),
      }
    }
  }

  return (
    <ModelContext.Provider value={model}>
      <FSContext.Provider value={fs}>
        <div className='app-container'>
          {/* Header */}
          <header className='app-header'>
            <div className='logo'>
              <div className='logo-icon'>
                <i className='pi pi-box' style={{ color: 'white', fontSize: '14px' }} />
              </div>
              <span>OpenSCAD AI Studio</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }} />
          </header>
    
          {/* Main content */}
          <main className='app-main'>
            {/* Left side: Editor + Viewer */}
            <div style={{ 
              flex: 1, 
              display: 'flex', 
              flexDirection: mode === 'multi' ? 'row' : 'column',
              position: 'relative',
              minWidth: 0,
            }}>
              <EditorPanel 
                className={`
                  panel editor-panel
                  opacity-animated
                  ${layout.mode === 'single' && layout.focus !== 'editor' ? 'opacity-0' : ''}
                  ${layout.mode === 'single' ? 'absolute-fill' : ''}
                `} 
                style={getPanelStyle('editor')} 
              />
              <ViewerPanel 
                className={`panel viewer-panel ${layout.mode === 'single' ? 'absolute-fill' : ''}`} 
                style={getPanelStyle('viewer')} 
              />
              <CustomizerPanel 
                className={`
                  panel
                  opacity-animated
                  ${layout.mode === 'single' && layout.focus !== 'customizer' ? 'opacity-0' : ''}
                  ${layout.mode === 'single' ? 'absolute-fill' : ''}
                `} 
                style={getPanelStyle('customizer')} 
              />
            </div>

            {/* Right side: AI Chat Panel */}
            {showAIPanel && (
              <AIChatPanel className="ai-chat-panel" />
            )}
          </main>

          {/* Footer */}
          <Footer />
          <ConfirmDialog />
        </div>
      </FSContext.Provider>
    </ModelContext.Provider>
  );
}
