import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import '@google/model-viewer';
import { 
  Upload, 
  FileBox, 
  CheckCircle2, 
  AlertCircle, 
  Download, 
  Loader2, 
  Box, 
  Cpu, 
  Zap,
  ArrowRight,
  ShieldCheck,
  Eye,
  X
} from 'lucide-react';

type TaskStatus = 'pending' | 'processing' | 'done' | 'error';

interface Task {
  id: string;
  status: TaskStatus;
  filename: string;
  error?: string;
  progress?: number;
  logs?: string[];
}

export default function App() {
  const [file, setFile] = useState<File | null>(null);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [task, setTask] = useState<Task | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const pollInterval = useRef<NodeJS.Timeout | null>(null);

  // Poll for status
  useEffect(() => {
    if (taskId && (!task || (task.status !== 'done' && task.status !== 'error'))) {
      pollInterval.current = setInterval(async () => {
        try {
          const res = await fetch(`/api/status/${taskId}`);
          if (res.ok) {
            const data = await res.json();
            setTask(data);
            if (data.status === 'done' || data.status === 'error') {
              if (pollInterval.current) clearInterval(pollInterval.current);
            }
          }
        } catch (err) {
          console.error("Polling error:", err);
        }
      }, 2000);
    }

    return () => {
      if (pollInterval.current) clearInterval(pollInterval.current);
    };
  }, [taskId, task]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      if (selectedFile.name.endsWith('.blend')) {
        setFile(selectedFile);
      } else {
        alert("Por favor, selecione um arquivo .blend");
      }
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        setTaskId(data.task_id);
        setTask({ id: data.task_id, status: 'pending', filename: file.name });
      } else {
        const err = await res.json();
        alert(err.error || "Erro no upload");
      }
    } catch (err) {
      console.error("Upload error:", err);
      alert("Erro ao conectar com o servidor");
    } finally {
      setIsUploading(false);
    }
  };

  const handleDownload = () => {
    if (taskId) {
      window.location.href = `/api/download/${taskId}`;
    }
  };

  const reset = () => {
    setFile(null);
    setTaskId(null);
    setTask(null);
  };

  const [history, setHistory] = useState<Task[]>([]);

  // Load history from localStorage on mount
  useEffect(() => {
    const savedHistory = localStorage.getItem('blend2glb_history');
    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory));
      } catch (e) {
        console.error("Error parsing history", e);
      }
    }
  }, []);

  // Update history when task status changes to done
  useEffect(() => {
    if (task && task.status === 'done') {
      setHistory(prev => {
        const exists = prev.find(h => h.id === task.id);
        if (exists) return prev;
        const newHistory = [task, ...prev].slice(0, 10); // Keep last 10
        localStorage.setItem('blend2glb_history', JSON.stringify(newHistory));
        return newHistory;
      });
    }
  }, [task]);

  const handleDownloadHistory = (id: string) => {
    window.location.href = `/api/download/${id}`;
  };

  const [showViewer, setShowViewer] = useState(false);
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);

  const handleView = (id: string) => {
    setViewerUrl(`/api/download/${id}`);
    setShowViewer(true);
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white font-sans selection:bg-blue-500/30 overflow-x-hidden">
      {/* 3D Viewer Modal */}
      <AnimatePresence>
        {showViewer && viewerUrl && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-xl flex items-center justify-center p-4 md:p-10"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="relative w-full max-w-5xl h-full max-h-[80vh] bg-white/[0.02] border border-white/10 rounded-[32px] overflow-hidden flex flex-col"
            >
              <div className="p-6 border-b border-white/5 flex justify-between items-center bg-black/20">
                <div className="flex items-center gap-3">
                  <Box className="w-5 h-5 text-blue-400" />
                  <span className="font-bold tracking-tight">Visualização 3D Real-time</span>
                </div>
                <button 
                  onClick={() => setShowViewer(false)}
                  className="p-2 hover:bg-white/10 rounded-full transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
              
              <div className="flex-1 relative bg-[#111]">
                {React.createElement('model-viewer', {
                  src: viewerUrl,
                  'camera-controls': true,
                  'auto-rotate': true,
                  'shadow-intensity': "1",
                  'environment-image': "neutral",
                  exposure: "1",
                  style: { width: '100%', height: '100%', backgroundColor: '#111' },
                  ar: true
                } as any, (
                  <div slot="progress-bar" className="absolute inset-0 flex items-center justify-center bg-black/50">
                    <Loader2 className="w-10 h-10 animate-spin text-blue-500" />
                  </div>
                ))}
              </div>

              <div className="p-6 bg-black/40 text-center">
                <p className="text-sm text-[#94a3b8]">Use o mouse para rotacionar e o scroll para dar zoom</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Background Glows */}
      <div className="fixed inset-0 glow-bg pointer-events-none z-0" />

      <div className="relative z-10 flex flex-col lg:grid lg:grid-cols-[280px_1fr] min-h-screen p-4 md:p-6 gap-4 md:gap-6">
        {/* Sidebar / Top Bar on Mobile */}
        <aside className="glass-panel rounded-[24px] p-6 md:p-8 flex flex-col shrink-0">
          <div className="flex items-center gap-3 mb-8 lg:mb-12">
            <div className="w-8 h-8 bg-gradient-to-br from-[#3b82f6] to-[#8b5cf6] rounded-lg shadow-lg shadow-blue-500/20 flex-shrink-0" />
            <span className="text-xl md:text-2xl font-extrabold tracking-tighter">BlenderFlux</span>
          </div>

          <div className="mb-6 lg:mb-10 flex-1 flex flex-col overflow-hidden">
            <div className="text-[10px] md:text-[11px] uppercase tracking-widest font-bold text-[#94a3b8] mb-4">Histórico de Downloads</div>
            <div className="space-y-2 overflow-y-auto pr-1 custom-scrollbar flex-1">
              {history.length > 0 ? (
                history.map((h) => (
                  <motion.div 
                    key={h.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="p-3 rounded-xl bg-white/[0.05] border border-white/10 hover:bg-white/[0.08] transition-colors cursor-pointer group"
                    onClick={() => handleDownloadHistory(h.id)}
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="text-[13px] font-medium truncate group-hover:text-blue-400 transition-colors">{h.filename.replace('.blend', '.glb')}</div>
                        <div className="text-[11px] text-[#94a3b8] mt-1 uppercase tracking-tighter">
                          ID: {h.id.slice(0, 8)}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button 
                          onClick={(e) => { e.stopPropagation(); handleView(h.id); }}
                          className="p-1.5 hover:bg-white/10 rounded-lg text-[#94a3b8] hover:text-white transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          onClick={(e) => { e.stopPropagation(); handleDownloadHistory(h.id); }}
                          className="p-1.5 hover:bg-white/10 rounded-lg text-[#94a3b8] hover:text-white transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))
              ) : (
                <div className="text-[13px] text-[#94a3b8] italic px-1">Nenhum download disponível</div>
              )}
            </div>
          </div>

          <div className="mt-auto hidden lg:block pt-6 border-t border-white/5">
            <div className="text-[11px] text-[#94a3b8] leading-relaxed">
              Cloud Engine v1.0.2<br />
              Render Deployment
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex flex-col gap-4 md:gap-6 lg:overflow-y-auto lg:pr-2 pb-8">
          {/* Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6">
            <div className="glass-panel rounded-[20px] p-5 flex flex-col justify-center">
              <div className="text-[12px] text-[#94a3b8] mb-1">Arquivos Convertidos</div>
              <div className="text-2xl font-semibold">1.2k</div>
            </div>
            <div className="glass-panel rounded-[20px] p-5 flex flex-col justify-center">
              <div className="text-[12px] text-[#94a3b8] mb-1">Tamanho Otimizado</div>
              <div className="text-2xl font-semibold">-42%</div>
            </div>
            <div className="glass-panel rounded-[20px] p-5 flex flex-col justify-center">
              <div className="text-[12px] text-[#94a3b8] mb-1">Status do Servidor</div>
              <div className="text-2xl font-semibold text-[#10b981]">Online</div>
            </div>
          </div>

          {/* Converter Card */}
          <div className="flex-1 glass-panel rounded-[24px] md:rounded-[32px] flex flex-col items-center justify-center text-center p-6 md:p-12 relative overflow-hidden min-h-[400px]">
            <AnimatePresence mode="wait">
              {!taskId ? (
                <motion.div
                  key="upload-zone"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 1.05 }}
                  className={`
                    w-full max-w-[480px] p-8 md:p-12 border-2 border-dashed rounded-[24px] cursor-pointer transition-all duration-500
                    ${isDragging ? 'border-[#3b82f6] bg-[#3b82f6]/5' : 'border-white/10 bg-white/[0.01] hover:border-[#3b82f6]/50 hover:bg-[#3b82f6]/3'}
                  `}
                  onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                      const f = e.dataTransfer.files[0];
                      if (f.name.endsWith('.blend')) setFile(f);
                    }
                  }}
                  onClick={() => document.getElementById('file-input')?.click()}
                >
                  <input id="file-input" type="file" accept=".blend" className="hidden" onChange={handleFileChange} />
                  
                  <div className="text-4xl md:text-5xl mb-6">📦</div>
                  <h2 className="text-2xl md:text-3xl font-bold tracking-tight mb-3">Conversor .blend Pro</h2>
                  <p className="text-[#94a3b8] mb-8 text-sm md:text-base max-w-[320px] mx-auto">
                    Arraste e solte seu arquivo Blender para gerar um GLB otimizado instantaneamente.
                  </p>

                  {file ? (
                    <div className="space-y-4">
                      <div className="px-4 py-2 bg-white/5 rounded-lg inline-block font-medium border border-white/10 text-sm truncate max-w-full">
                        {file.name}
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleUpload(); }}
                        disabled={isUploading}
                        className="w-full py-4 bg-white text-black rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-[#3b82f6] hover:text-white transition-all active:scale-95 disabled:opacity-50"
                      >
                        {isUploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Zap className="w-5 h-5" />}
                        {isUploading ? 'Enviando...' : 'Iniciar Conversão'}
                      </button>
                    </div>
                  ) : (
                    <div className="px-6 py-3 bg-white/5 rounded-xl inline-block font-medium border border-white/10 group-hover:border-[#3b82f6]/30 transition-colors text-sm md:text-base">
                      Selecionar Arquivo
                    </div>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="status-panel"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="w-full max-w-[520px] bg-black/40 backdrop-blur-xl border border-white/10 rounded-[24px] p-6 md:p-8 text-left shadow-2xl"
                >
                  <div className="flex justify-between items-center mb-4 gap-4">
                    <div className="text-sm truncate">
                      Status: <span className="font-semibold text-blue-400">{task?.filename}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-mono text-[#fbbf24] whitespace-nowrap">
                      <div className={`w-2 h-2 rounded-full bg-[#fbbf24] shadow-[0_0_8px_#fbbf24] ${task?.status === 'processing' ? 'animate-pulse' : ''}`} />
                      {task?.status === 'done' ? '100%' : task?.status === 'error' ? 'Erro' : `${task?.progress || 0}%`}
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="h-[8px] bg-white/5 rounded-full overflow-hidden mb-6 border border-white/5">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: task?.status === 'done' ? '100%' : task?.status === 'error' ? '0%' : `${task?.progress || 0}%` }}
                      className="h-full bg-gradient-to-r from-[#3b82f6] via-[#8b5cf6] to-[#3b82f6] bg-[length:200%_100%] animate-shimmer shadow-[0_0_20px_rgba(59,130,246,0.4)]"
                    />
                  </div>

                  {/* Timeline / Logs */}
                  <div className="mb-8 space-y-3 max-h-[160px] overflow-y-auto pr-2 custom-scrollbar">
                    <div className="text-[10px] uppercase tracking-widest font-bold text-[#94a3b8] mb-2">Linha do Tempo</div>
                    {task?.logs && task.logs.length > 0 ? (
                      task.logs.map((log, idx) => (
                        <motion.div 
                          key={idx}
                          initial={{ opacity: 0, x: -5 }}
                          animate={{ opacity: 1, x: 0 }}
                          className="flex items-start gap-3 text-[12px]"
                        >
                          <div className="mt-1.5 w-1.5 h-1.5 rounded-full bg-blue-500/50 shrink-0" />
                          <span className={idx === task.logs!.length - 1 ? "text-white font-medium" : "text-[#94a3b8]"}>
                            {log}
                          </span>
                        </motion.div>
                      ))
                    ) : (
                      <div className="flex items-start gap-3 text-[12px] text-[#94a3b8] animate-pulse">
                        <div className="mt-1.5 w-1.5 h-1.5 rounded-full bg-white/20 shrink-0" />
                        Iniciando motores de conversão...
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-4 border-t border-white/5">
                    <div className="text-[13px] text-[#94a3b8]">
                      {task?.status === 'done' ? 'Conversão finalizada!' : task?.status === 'error' ? 'Falha no processo' : 'Processando em nuvem...'}
                    </div>
                    
                    {task?.status === 'done' ? (
                      <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
                        <button
                          onClick={() => handleView(task.id)}
                          className="px-6 py-3 bg-white/5 text-white border border-white/10 rounded-xl font-bold text-sm hover:bg-white/10 transition-all active:scale-95 flex items-center justify-center gap-2"
                        >
                          <Eye className="w-4 h-4" /> Visualizar
                        </button>
                        <button
                          onClick={handleDownload}
                          className="px-8 py-3 bg-white text-black rounded-xl font-bold text-sm hover:bg-[#3b82f6] hover:text-white transition-all active:scale-95 shadow-lg shadow-white/5"
                        >
                          Baixar .GLB
                        </button>
                      </div>
                    ) : (
                      <button
                        disabled
                        className="w-full sm:w-auto px-8 py-3 bg-white/5 text-white/20 border border-white/10 rounded-xl font-bold text-sm cursor-not-allowed flex items-center justify-center gap-2"
                      >
                        {task?.status === 'error' ? 'Erro' : <><Loader2 className="w-4 h-4 animate-spin" /> {task?.progress || 0}%</>}
                      </button>
                    )}
                  </div>

                  {task?.status === 'error' && (
                    <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-xs text-red-400 break-words">
                      {task.error || 'Erro desconhecido'}
                    </div>
                  )}

                  {(task?.status === 'done' || task?.status === 'error') && (
                    <button 
                      onClick={reset}
                      className="mt-6 w-full py-2 text-xs text-[#94a3b8] hover:text-white transition-colors uppercase tracking-widest font-bold"
                    >
                      Converter outro arquivo
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Bottom Info */}
          <div className="flex flex-wrap justify-center gap-4 md:gap-10 text-[#94a3b8] text-[10px] md:text-[12px] mb-4">
            <span className="flex items-center gap-2"><Cpu className="w-3 h-3" /> Compressão DRACO ativa</span>
            <span className="flex items-center gap-2"><Box className="w-3 h-3" /> Texturas 2K</span>
            <span className="flex items-center gap-2"><Zap className="w-3 h-3" /> Malha Decimada</span>
          </div>
        </main>
      </div>
    </div>
  );
}

function FeatureCard({ icon, title, desc }: { icon: React.ReactNode, title: string, desc: string }) {
  return (
    <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/10 hover:border-white/20 transition-colors group">
      <div className="mb-4 inline-flex items-center justify-center w-10 h-10 rounded-lg bg-white/5 border border-white/10 group-hover:scale-110 transition-transform">
        {icon}
      </div>
      <h4 className="font-bold mb-2">{title}</h4>
      <p className="text-sm text-white/40 leading-relaxed">{desc}</p>
    </div>
  );
}
