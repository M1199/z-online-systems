import { useState } from 'react';
import { Terminal, ShieldCheck, Play, Trash2, Globe, Send, RefreshCw } from 'lucide-react';

export interface WebhookLog {
  id: string;
  timestamp: string;
  orderId: string;
  product: string;
  status: string;
  payload: string;
  url: string;
  httpStatus: number;
  latencyMs: number;
}

interface WebhookLoggerProps {
  language: 'ar' | 'en';
  logs: WebhookLog[];
  onClearLogs: () => void;
}

export default function WebhookLogger({ language, logs, onClearLogs }: WebhookLoggerProps) {
  const isRTL = language === 'ar';
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="backdrop-blur-md overflow-hidden rounded-3xl border border-white dark:border-gray-800/40 bg-white/70 dark:bg-[#0c0f17]/40 shadow-sm">
      
      {/* Logger Header Bar */}
      <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50 px-5 py-3.5 dark:border-gray-800/60 dark:bg-[#0b0e14]">
        <div className="flex items-center gap-2.5 text-gray-700 dark:text-gray-300">
          <Terminal className="h-4.5 w-4.5 text-indigo-500 animate-pulse" />
          <h4 className="font-mono text-xs font-bold uppercase tracking-wider">
            {language === 'ar' ? 'سجل تتبع المطور والـ Webhooks الهوائية' : 'Webhook & API Event Tracker Console'}
          </h4>
          <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-indigo-50 px-1.5 font-mono text-[9px] font-bold text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400">
            {logs.length}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            id="toggle-console-expanded"
            onClick={() => setIsExpanded(!isExpanded)}
            className="font-sans text-[10px] font-bold text-indigo-500 hover:text-indigo-700 dark:hover:text-indigo-400 cursor-pointer uppercase tracking-widest leading-none button-no-outline"
          >
            {isExpanded 
              ? (language === 'ar' ? 'تقليص العرض ⇅' : 'Collapse View ⇅') 
              : (language === 'ar' ? 'توسيع العرض ⇅' : 'Expand View ⇅')
            }
          </button>
          
          {logs.length > 0 && (
            <button
              id="clear-logs-btn"
              onClick={onClearLogs}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/20"
              title={language === 'ar' ? 'مسح السجلات' : 'Clear Logs'}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Embedded Terminal screen */}
      <div 
        className={`bg-gray-950 px-5 py-3.5 font-mono text-[11px] leading-relaxed text-gray-300 overflow-y-auto transition-all duration-300
          ${isExpanded ? 'max-h-96' : 'max-h-44'}
        `}
        dir="ltr"
      >
        {logs.length === 0 ? (
          <div className="py-6 text-center text-gray-500 select-none">
            <span className="text-[#3b82f6]">❯</span> Wait for status changes or active auto-refresh triggers to capture outgoing payloads.
            <div className="mt-2 text-gray-600 font-sans text-[10px]">
              (💡 Try changing an order's status to instantly watch outgoing Webhooks in real time)
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {logs.map((log) => {
              const isIncoming = log.url.includes("INCOMING") || log.status.includes("SUCCESS") || log.status.includes("REJECTED") || log.id.startsWith("srv-log-");
              const isFailed = log.httpStatus >= 400;

              return (
                <div key={log.id} className={`border-l-2 pl-3.5 space-y-1 ${isFailed ? 'border-rose-500' : isIncoming ? 'border-emerald-500' : 'border-indigo-500'}`}>
                  {/* Outgoing or Incoming Call meta row */}
                  <div className="flex flex-wrap items-center gap-x-2.5 text-gray-500">
                    <span className="text-gray-400">[{log.timestamp}]</span>
                    {isIncoming ? (
                      <span className="text-emerald-500 font-bold uppercase">← INCOMING FROM N8N</span>
                    ) : (
                      <span className="text-indigo-400 font-semibold uppercase">OUTBOUND TO N8N →</span>
                    )}
                    <span className={`rounded px-1 md:px-1.5 py-0.5 text-[10px] font-extrabold ${isFailed ? 'bg-rose-950/40 text-rose-400' : isIncoming ? 'bg-emerald-950/40 text-emerald-400' : 'bg-indigo-950/40 text-indigo-400'}`}>
                      POST
                    </span>
                    <span className="text-gray-300 break-all select-all">{log.url}</span>
                  </div>

                  {/* Event payload log details */}
                  <div className={isFailed ? "text-rose-400" : isIncoming ? "text-emerald-400" : "text-emerald-400"}>
                    {isIncoming ? (
                      isFailed ? (
                        <span>❌ Order rejected: <span className="text-white font-bold font-sans">Missing customer_name or phone fields! Check your N8N payload fields.</span></span>
                      ) : (
                        <span>✅ Custom order parsed: <span className="text-white font-bold">{log.orderId}</span> - Product: <span className="text-emerald-300">{log.product}</span></span>
                      )
                    ) : (
                      <>
                        <span>🚀 Trigger event: </span>
                        <span className="text-white font-bold">order.status_updated</span>
                        <span> - Order </span>
                        <span className="text-cyan-400 font-bold">{log.orderId}</span>
                        <span> set to </span>
                        <span className="text-yellow-400 font-bold uppercase">[{log.status}]</span>
                      </>
                    )}
                  </div>

                  {/* Response Code meta row */}
                  <div className="flex flex-wrap items-center gap-x-2.5">
                    <span className={isFailed ? "text-rose-500" : "text-emerald-500"}>
                      {isFailed ? "⚠ Server Error:" : isIncoming ? "✔ Server Response:" : "✔ Webhook Response:"}
                    </span>
                    <span className={`rounded px-1 py-0.2 text-[10px] font-black ${isFailed ? 'bg-rose-950 text-rose-400' : 'bg-emerald-950 text-emerald-400'}`}>
                      HTTP {log.httpStatus} {isFailed ? 'BAD REQUEST' : 'OK'}
                    </span>
                    <span className="text-gray-500">|</span>
                    <span className="text-gray-400">Latency: <span className="text-emerald-400 font-bold">{log.latencyMs}ms</span></span>
                    <span className="text-gray-500">|</span>
                    <span className="text-blue-400 italic">
                      {isIncoming ? "N8N Multi-Format Receiver" : "Reactive Webhook Update"}
                    </span>
                  </div>

                  {/* Stringified Payload Box */}
                  <details className="cursor-pointer text-gray-500 hover:text-gray-400">
                    <summary className="font-sans text-[10px] underline select-none outline-none">
                      {isIncoming ? (language === 'ar' ? 'عرض تفاصيل الحمولة المستلمة من N8N' : 'View received N8N JSON payload body') : (language === 'ar' ? 'عرض تفاصيل الحمولة المرسلة' : 'View outgoing JSON payload body')}
                    </summary>
                    <pre className={`mt-1.5 rounded-lg bg-gray-905/60 p-3 text-[10px] border select-all overflow-x-auto ${isFailed ? 'text-rose-400 border-rose-950/20' : 'border-white/5 text-emerald-400'}`}>
                      {log.payload}
                    </pre>
                  </details>
                </div>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
}
