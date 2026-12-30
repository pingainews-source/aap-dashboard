import { createContext, useContext, useState, type ReactNode } from 'react';

interface Tip { x: number; y: number; title: string; rows: [string, string][] }
const Ctx = createContext<(t: Tip | null) => void>(() => {});

export function TooltipProvider({ children }: { children: ReactNode }) {
  const [tip, setTip] = useState<Tip | null>(null);
  return (
    <Ctx.Provider value={setTip}>
      {children}
      {tip && (
        <div
          className="tip"
          role="status"
          style={{ left: Math.min(tip.x + 14, innerWidth - 200), top: tip.y + 14 }}
        >
          <b>{tip.title}</b>
          {tip.rows.map(([k, v]) => (
            <div className="r num" key={k}>
              <span>{k}</span>
              <span>{v}</span>
            </div>
          ))}
        </div>
      )}
    </Ctx.Provider>
  );
}

export const useTooltip = () => useContext(Ctx);
