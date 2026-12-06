import React, { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";

const styles = `
  :root {
    --default-font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Ubuntu, 'Helvetica Neue', Helvetica, Arial, sans-serif;
  }

  html,
  body,
  #root {
    margin: 0;
    padding: 0;
    min-height: 100%;
    width: 100%;
    font-family: Inter, var(--default-font-family);
    overflow-x: hidden;
  }

  .main-container {
    display: flex;
    flex-direction: column;
    width: 100%;
    min-height: 100vh;
    min-height: 100dvh;
    background: #ffffff;
  }

  .top-nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px 20px;
    padding: 14px clamp(16px, 3vw, 28px);
    background: #ffffff;
    border-bottom: 1px solid #e5e7eb;
    flex-shrink: 0;
  }

  .logo {
    display: block;
    height: 60px;
  }

  .nav-items {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 24px;
    font-size: 14px;
  }

  .nav-items a {
    color: #374151;
    text-decoration: none;
  }

  .nav-items a.active {
    color: #000000;
    font-weight: 600;
  }

  .content {
    display: flex;
    flex: 1;
    align-items: stretch;
    gap: 24px;
    padding: clamp(16px, 3vw, 28px);
    background: #f9fafb;
    overflow: auto;
  }

  .sidebar {
    flex: 0 0 280px;
    width: 280px;
    max-width: 100%;
    background: white;
    border-radius: 18px;
    border: 1px solid #e5e7eb;
    padding: 16px;
    overflow-y: auto;
  }

  .main-editor {
    flex: 1;
    min-width: 0;
    background: white;
    border-radius: 18px;
    border: 1px solid #e5e7eb;
    display: flex;
    flex-direction: column;
  }

  .editor-header {
    padding: 16px;
    border-bottom: 1px solid #e5e7eb;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    flex-shrink: 0;
  }

  .editor-title {
    font-size: 16px;
    font-weight: 600;
  }

  .run-button {
    background: #2563eb;
    color: white;
    border: none;
    padding: 10px 16px;
    border-radius: 999px;
    font-size: 14px;
    cursor: pointer;
  }

  .run-button:hover {
    background: #1d4ed8;
  }

  .editor-content {
    flex: 1;
    display: flex;
    gap: 16px;
    padding: 16px;
    overflow: auto;
    min-width: 0;
  }

  .code-panel,
  .output-panel {
    flex: 1;
    min-width: 0;
    border: 1px solid #e5e7eb;
    border-radius: 16px;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .panel-header {
    padding: 8px 16px;
    background: #f9fafb;
    border-bottom: 1px solid #e5e7eb;
    font-size: 14px;
    font-weight: 500;
    flex-shrink: 0;
  }

  .panel-content {
    padding: 16px;
    font-family: monospace;
    font-size: 14px;
    line-height: 1.5;
    overflow: auto;
    white-space: pre-wrap;
    flex: 1;
  }

  .code-panel .panel-content {
    background: #1e1e1e;
    color: #d4d4d4;
  }

  .sidebar-title {
    font-size: 14px;
    font-weight: 600;
    margin-bottom: 12px;
  }

  .example-list {
    list-style: none;
    padding: 0;
    margin: 0;
  }

  .example-item {
    padding: 10px 12px;
    border-radius: 12px;
    cursor: pointer;
    font-size: 14px;
    color: #374151;
  }

  .example-item:hover {
    background: #f3f4f6;
  }

  .example-item.selected {
    background: #e0e7ff;
    font-weight: 600;
  }

  @media (max-width: 900px) {
    .content {
      flex-direction: column;
    }

    .sidebar {
      width: 100%;
      flex-basis: auto;
    }

    .editor-content {
      flex-direction: column;
    }

    .panel-content {
      max-height: 320px;
    }
  }

  @media (max-width: 560px) {
    .top-nav {
      justify-content: center;
    }

    .nav-items {
      justify-content: center;
      gap: 12px 16px;
    }

    .editor-header {
      flex-wrap: wrap;
    }

    .run-button {
      width: 100%;
    }
  }
`;

function Workbench() {
  const { t } = useTranslation();
  const examples = [
    {
      name: "Basic Chat Completion",
      code: `const response = await baje.complete({
  messages: [
    { role: "system", content: "You are a helpful assistant." },
    { role: "user", content: "Tell me about Barbados." }
  ],
  temperature: 0.7,
  max_tokens: 150
});`,
      response: "Barbados is an island country in the Caribbean..."
    },
    {
      name: "Streaming Response",
      code: `// Code for streaming response`,
      response: "Streaming response example..."
    },
    {
      name: "Function Calling",
      code: `// Code for function calling`,
      response: "Function calling example..."
    },
    {
      name: "Classification",
      code: `// Code for classification`,
      response: "Classification example..."
    },
    {
      name: "Text Analysis",
      code: `// Code for text analysis`,
      response: "Text analysis example..."
    }
  ];

  const [selectedExample, setSelectedExample] = useState(0);
  const [currentCode, setCurrentCode] = useState(examples[0].code);
  const [output, setOutput] = useState("");

  useEffect(() => {
    setCurrentCode(examples[selectedExample].code);
    setOutput("");
  }, [selectedExample]);

  const runCode = () => {
    setOutput(t(examples[selectedExample].response));
  };

  return (
    <>
      <style>{styles}</style>
      <div className="main-container">
        <nav className="top-nav">
          <Link to="/chat">
            <img src="/isle-ai-logo.png" alt="Isle Logo" className="logo" />
          </Link>
          <div className="nav-items">
            <NavLink to="/dashboard" className={({ isActive }) => isActive ? "active" : ""}>
              {t("Dashboard")}
            </NavLink>
            <NavLink to="/workbench" className={({ isActive }) => isActive ? "active" : ""}>
              {t("Workbench")}
            </NavLink>
            <NavLink to="/settings" className={({ isActive }) => isActive ? "active" : ""}>
              {t("Settings")}
            </NavLink>
          </div>
        </nav>

        <main className="content">
          <aside className="sidebar">
            <div className="sidebar-title">{t("Examples")}</div>
            <ul className="example-list">
              {examples.map((example, idx) => (
                <li
                  key={idx}
                  className={`example-item ${selectedExample === idx ? "selected" : ""}`}
                  onClick={() => setSelectedExample(idx)}
                >
                  {t(example.name)}
                </li>
              ))}
            </ul>
          </aside>

          <div className="main-editor">
            <div className="editor-header">
              <div className="editor-title">{t("API Playground")}</div>
              <button className="run-button" onClick={runCode}>{t("Run")}</button>
            </div>
            <div className="editor-content">
              <div className="code-panel">
                <div className="panel-header">{t("Code")}</div>
                <div className="panel-content">
                  <pre>{currentCode}</pre>
                </div>
              </div>
              <div className="output-panel">
                <div className="panel-header">{t("Output")}</div>
                <div className="panel-content">
                  {output || t("Output will appear here after running the code.")}
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </>
  );
}

export default Workbench;
