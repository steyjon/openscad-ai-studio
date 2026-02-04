// AI Chat Panel Component for OpenSCAD code generation using Google Gemini

import React, { useState, useRef, useEffect, useContext } from 'react';
import { Button } from 'primereact/button';
import { InputTextarea } from 'primereact/inputtextarea';
import { ProgressSpinner } from 'primereact/progressspinner';
import { ModelContext } from './contexts';
import * as monaco from 'monaco-editor';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

const OPENSCAD_SYSTEM_PROMPT = `You are an expert OpenSCAD programmer and 3D modeling assistant. Your role is to help users create 3D models by generating clean, well-documented OpenSCAD code.

## Guidelines:
1. Always generate complete, runnable OpenSCAD code
2. Include helpful comments explaining the code structure
3. Use modules for reusable components
4. Follow OpenSCAD best practices for parametric design
5. Use meaningful variable names with clear documentation

## OpenSCAD Documentation Resources:
- Official Documentation: https://openscad.org/documentation.html
- Language Reference: https://en.wikibooks.org/wiki/OpenSCAD_User_Manual
- Cheat Sheet: https://openscad.org/cheatsheet/

## Key OpenSCAD Concepts:
- Primitives: cube(), sphere(), cylinder(), polyhedron()
- 2D Shapes: circle(), square(), polygon(), text()
- Transformations: translate(), rotate(), scale(), mirror()
- Boolean Operations: union(), difference(), intersection()
- Extrusion: linear_extrude(), rotate_extrude()
- Modules: Use 'module name() { }' for reusable components
- Variables: Use '$' prefix for special variables ($fn, $fa, $fs)
- Loops: for() loops for repetitive patterns
- Conditionals: if/else for conditional geometry

## Response Format:
When generating code, provide ONLY the OpenSCAD code without markdown code blocks or explanations outside the code.
Include all explanations as comments within the code itself.
Start your response directly with the OpenSCAD code.

Example of good output:
// Parametric Box with Lid
// This creates a customizable box with a snap-fit lid

// Parameters
box_width = 50;
box_depth = 30;
box_height = 25;
wall_thickness = 2;

// Main box body
module box_body() {
    difference() {
        cube([box_width, box_depth, box_height]);
        translate([wall_thickness, wall_thickness, wall_thickness])
            cube([box_width - 2*wall_thickness, 
                  box_depth - 2*wall_thickness, 
                  box_height]);
    }
}

box_body();`;

export default function AIChatPanel({ className, style }: { className?: string; style?: React.CSSProperties }) {
  const model = useContext(ModelContext);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoFixStatus, setAutoFixStatus] = useState<{
    active: boolean;
    attempts: number;
    errorSummary: string;
  } | null>(null);
  const autoFixRef = useRef({ signature: '', attempts: 0 });
  const hasUserPromptedRef = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const maxAutoFixAttempts = 3;

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const sendPrompt = async (prompt: string, options?: { isAutoFix?: boolean }) => {
    if (!prompt.trim() || isLoading) return;

    const userMessage: Message = {
      role: 'user',
      content: prompt.trim(),
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    if (!options?.isAutoFix) {
      hasUserPromptedRef.current = true;
      setInput('');
      // Clear auto-fix status when user sends a new message
      setAutoFixStatus(null);
      autoFixRef.current = { signature: '', attempts: 0 };
    }
    setIsLoading(true);
    setError(null);

    try {
      const apiKey = process.env.GEMINI_API_KEY;
      
      if (!apiKey) {
        throw new Error('Gemini API key not configured. Please add GEMINI_API_KEY to your .env.local file.');
      }

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-preview:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [{ text: OPENSCAD_SYSTEM_PROMPT }],
              },
              {
                role: 'model',
                parts: [{ text: 'I understand. I will generate clean, well-documented OpenSCAD code based on your requests. I will provide only the code with inline comments, no markdown formatting.' }],
              },
              ...messages.map(msg => ({
                role: msg.role === 'user' ? 'user' : 'model',
                parts: [{ text: msg.content }],
              })),
              {
                role: 'user',
                parts: [{ text: userMessage.content }],
              },
            ],
            generationConfig: {
              temperature: 0.7,
              topK: 40,
              topP: 0.95,
              maxOutputTokens: 8192,
            },
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error?.message || 'Failed to get response from Gemini');
      }

      const data = await response.json();
      const assistantContent = data.candidates?.[0]?.content?.parts?.[0]?.text || 'No response generated';

      const assistantMessage: Message = {
        role: 'assistant',
        content: assistantContent,
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, assistantMessage]);

      // Auto-insert code into editor
      if (model && assistantContent.trim()) {
        // Clean up any markdown code blocks if present
        let cleanCode = assistantContent
          .replace(/^```(?:openscad|scad)?\n?/gm, '')
          .replace(/```$/gm, '')
          .trim();
        
        model.source = cleanCode;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;
    await sendPrompt(input);
  };

  // Check if an error is a CODE error (fixable by AI) vs a SYSTEM error (not fixable)
  const isCodeError = (error: string): boolean => {
    // System/file errors that Gemini cannot fix - these are runtime issues, not code issues
    const systemErrorPatterns = [
      /Failed to read output file/i,
      /ErrnoError/i,
      /FS error/i,
      /out of memory/i,
      /CGAL error/i,
      /memory allocation/i,
      /timeout/i,
    ];
    
    return !systemErrorPatterns.some(pattern => pattern.test(error));
  };

  const hasActualCodeErrors = () => {
    if (!model) return false;
    
    // Check for runtime errors, but only if they're code-related (not system errors)
    if (model.state.error && isCodeError(model.state.error)) {
      return true;
    }
    
    // Check for parser/compiler errors (only Error severity, not warnings)
    const markers = model.state.lastCheckerRun?.markers ?? [];
    const errorMarkers = markers.filter(m => m.severity === monaco.MarkerSeverity.Error);
    return errorMarkers.length > 0;
  };

  const buildErrorSummary = () => {
    if (!model) return '';
    const parts: string[] = [];
    
    // Only include runtime errors if they're code-related
    if (model.state.error && isCodeError(model.state.error)) {
      parts.push(`Runtime error: ${model.state.error}`);
    }
    
    const markers = model.state.lastCheckerRun?.markers ?? [];
    const errorMarkers = markers.filter(m => m.severity === monaco.MarkerSeverity.Error);
    if (errorMarkers.length > 0) {
      parts.push('Compiler errors:');
      for (const m of errorMarkers.slice(0, 10)) {
        parts.push(`- Line ${m.startLineNumber}, Col ${m.startColumn}: ${m.message}`);
      }
    }
    return parts.join('\n');
  };

  const tryAutoFix = async (errorSummary: string) => {
    if (!model) return;
    const prompt = `The current OpenSCAD code has errors. Please fix the code and return a full corrected OpenSCAD file.\n\nError details:\n${errorSummary}\n\nCurrent code:\n${model.source}\n\nRequirements:\n- Output ONLY OpenSCAD code, no markdown or extra text.\n- Keep the intent of the model requested.\n- Ensure the code runs without errors.\n`;
    await sendPrompt(prompt, { isAutoFix: true });
  };

  // Auto-fix effect - only triggers on actual CODE errors, not system errors or log output
  useEffect(() => {
    if (!model) return;
    if (!hasUserPromptedRef.current) return;
    if (isLoading) return;
    if (!model.source || model.source.trim().length === 0) return;
    
    const hasErrors = hasActualCodeErrors();
    
    // Don't auto-fix if there are no actual code errors
    // This prevents triggering on:
    // - Normal log output (cache stats, render times, etc.)
    // - System errors (file I/O, memory, etc.) that AI can't fix
    if (!hasErrors) {
      // Clear auto-fix status if there are no errors
      if (autoFixStatus) {
        setAutoFixStatus(null);
      }
      return;
    }
    
    // We have code errors - proceed with auto-fix
    // (Even if there's old output from a previous successful render)
    
    const errorSummary = buildErrorSummary();
    if (!errorSummary) return;

    // Create a stable signature based on the actual error content
    const signature = `${errorSummary}`;
    if (autoFixRef.current.signature !== signature) {
      autoFixRef.current.signature = signature;
      autoFixRef.current.attempts = 0;
    }

    if (autoFixRef.current.attempts >= maxAutoFixAttempts) {
      // Show that max attempts reached
      setAutoFixStatus({
        active: false,
        attempts: autoFixRef.current.attempts,
        errorSummary: errorSummary.split('\n')[0] || 'Code error', // First line only
      });
      return;
    }

    autoFixRef.current.attempts += 1;
    
    // Update UI with auto-fix status
    setAutoFixStatus({
      active: true,
      attempts: autoFixRef.current.attempts,
      errorSummary: errorSummary.split('\n')[0] || 'Code error', // First line only
    });
    
    tryAutoFix(errorSummary);
  }, [model?.state.error, model?.state.lastCheckerRun?.markers]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const clearChat = () => {
    setMessages([]);
    setError(null);
    setAutoFixStatus(null);
    autoFixRef.current = { signature: '', attempts: 0 };
    hasUserPromptedRef.current = false;
  };

  return (
    <div className={`ai-chat-panel ${className || ''}`} style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      background: 'var(--surface-ground)',
      borderLeft: '1px solid var(--surface-border)',
      ...style,
    }}>
      {/* Header */}
      <div style={{
        padding: '1rem',
        borderBottom: '1px solid var(--surface-border)',
        background: 'var(--surface-card)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <i className="pi pi-sparkles" style={{ color: 'var(--primary-color)', fontSize: '1.25rem' }} />
          <span style={{ fontWeight: 600, fontSize: '1rem' }}>AI Assistant</span>
        </div>
        <Button
          icon="pi pi-trash"
          className="p-button-text p-button-sm"
          onClick={clearChat}
          tooltip="Clear chat"
          tooltipOptions={{ position: 'left' }}
        />
      </div>

      {/* Welcome message when empty */}
      {messages.length === 0 && (
        <div style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem',
          textAlign: 'center',
          color: 'var(--text-color-secondary)',
        }}>
          <i className="pi pi-box" style={{ fontSize: '3rem', marginBottom: '1rem', opacity: 0.5 }} />
          <h3 style={{ margin: '0 0 0.5rem 0', color: 'var(--text-color)' }}>Create 3D Models with AI</h3>
          <p style={{ margin: 0, maxWidth: '300px', lineHeight: 1.5 }}>
            Describe the 3D model you want to create, and I'll generate the OpenSCAD code for you.
          </p>
          <div style={{ marginTop: '1.5rem', fontSize: '0.875rem' }}>
            <p style={{ margin: '0.5rem 0' }}>Try asking:</p>
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem',
              marginTop: '0.5rem',
            }}>
              {[
                'Create a simple gear with 20 teeth',
                'Make a phone stand with adjustable angle',
                'Design a parametric enclosure box',
              ].map((suggestion, i) => (
                <Button
                  key={i}
                  label={suggestion}
                  className="p-button-outlined p-button-sm"
                  style={{ whiteSpace: 'normal', textAlign: 'left' }}
                  onClick={() => {
                    setInput(suggestion);
                    textareaRef.current?.focus();
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Messages */}
      {messages.length > 0 && (
        <div style={{
          flex: 1,
          overflowY: 'auto',
          padding: '1rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
        }}>
          {messages.map((msg, idx) => (
            <div
              key={idx}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: msg.role === 'user' ? 'flex-end' : 'flex-start',
              }}
            >
              <div
                style={{
                  maxWidth: '85%',
                  padding: '0.75rem 1rem',
                  borderRadius: msg.role === 'user' ? '1rem 1rem 0.25rem 1rem' : '1rem 1rem 1rem 0.25rem',
                  background: msg.role === 'user' ? 'var(--primary-color)' : 'var(--surface-card)',
                  color: msg.role === 'user' ? 'white' : 'var(--text-color)',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                }}
              >
                <pre style={{
                  margin: 0,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  fontFamily: msg.role === 'assistant' ? 'monospace' : 'inherit',
                  fontSize: msg.role === 'assistant' ? '0.8rem' : '0.9rem',
                  lineHeight: 1.5,
                }}>
                  {msg.content}
                </pre>
              </div>
              <span style={{
                fontSize: '0.7rem',
                color: 'var(--text-color-secondary)',
                marginTop: '0.25rem',
                padding: '0 0.5rem',
              }}>
                {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          ))}
          {isLoading && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem' }}>
              <ProgressSpinner style={{ width: '20px', height: '20px' }} strokeWidth="4" />
              <span style={{ color: 'var(--text-color-secondary)', fontSize: '0.875rem' }}>Generating code...</span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      )}

      {/* Code status indicator - always visible */}
      <div style={{
        margin: '0 1rem 0.5rem 1rem',
        padding: '0.5rem 0.75rem',
        background: !autoFixStatus 
          ? 'var(--green-50)' 
          : autoFixStatus.active 
            ? 'var(--yellow-50)' 
            : autoFixStatus.attempts >= maxAutoFixAttempts 
              ? 'var(--orange-50)' 
              : 'var(--green-50)',
        border: `1px solid ${!autoFixStatus 
          ? 'var(--green-200)' 
          : autoFixStatus.active 
            ? 'var(--yellow-200)' 
            : autoFixStatus.attempts >= maxAutoFixAttempts 
              ? 'var(--orange-200)' 
              : 'var(--green-200)'}`,
        borderRadius: '0.5rem',
        fontSize: '0.8rem',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {!autoFixStatus ? (
            <>
              <i className="pi pi-check-circle" style={{ color: 'var(--green-700)' }} />
              <span style={{ color: 'var(--green-700)', fontWeight: 500 }}>
                No errors
              </span>
            </>
          ) : autoFixStatus.active ? (
            <>
              <i className="pi pi-spin pi-cog" style={{ color: 'var(--yellow-700)' }} />
              <span style={{ color: 'var(--yellow-700)', fontWeight: 500 }}>
                Auto-fixing error (attempt {autoFixStatus.attempts}/{maxAutoFixAttempts})
              </span>
            </>
          ) : autoFixStatus.attempts >= maxAutoFixAttempts ? (
            <>
              <i className="pi pi-exclamation-circle" style={{ color: 'var(--orange-700)' }} />
              <span style={{ color: 'var(--orange-700)', fontWeight: 500 }}>
                Auto-fix failed after {autoFixStatus.attempts} attempts
              </span>
            </>
          ) : (
            <>
              <i className="pi pi-check-circle" style={{ color: 'var(--green-700)' }} />
              <span style={{ color: 'var(--green-700)', fontWeight: 500 }}>
                Fixed after {autoFixStatus.attempts} attempt{autoFixStatus.attempts > 1 ? 's' : ''}
              </span>
            </>
          )}
        </div>
        {autoFixStatus?.errorSummary && (
          <div style={{ 
            marginTop: '0.25rem', 
            fontSize: '0.75rem', 
            color: 'var(--text-color-secondary)',
            fontFamily: 'monospace',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}>
            {autoFixStatus.errorSummary}
          </div>
        )}
      </div>

      {/* Error display */}
      {error && (
        <div style={{
          margin: '0 1rem',
          padding: '0.75rem',
          background: 'var(--red-50)',
          border: '1px solid var(--red-200)',
          borderRadius: '0.5rem',
          color: 'var(--red-700)',
          fontSize: '0.875rem',
        }}>
          <i className="pi pi-exclamation-triangle" style={{ marginRight: '0.5rem' }} />
          {error}
        </div>
      )}

      {/* Input area */}
      <div style={{
        padding: '1rem',
        borderTop: '1px solid var(--surface-border)',
        background: 'var(--surface-card)',
      }}>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <InputTextarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe the 3D model you want to create..."
            autoResize
            rows={1}
            style={{
              flex: 1,
              resize: 'none',
              maxHeight: '120px',
            }}
            disabled={isLoading}
          />
          <Button
            icon={isLoading ? 'pi pi-spin pi-spinner' : 'pi pi-send'}
            onClick={sendMessage}
            disabled={!input.trim() || isLoading}
            style={{ alignSelf: 'flex-end' }}
          />
        </div>
        <div style={{
          marginTop: '0.5rem',
          fontSize: '0.7rem',
          color: 'var(--text-color-secondary)',
          textAlign: 'center',
        }}>
          Powered by Google Gemini • Press Enter to send
        </div>
      </div>
    </div>
  );
}
