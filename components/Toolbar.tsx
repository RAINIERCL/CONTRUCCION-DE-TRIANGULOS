import React, { useState, useEffect, useRef } from 'react';
import { Tool } from '../types';
import ToolIcon from './ToolIcons';

interface ToolbarProps {
  currentTool: Tool;
  setTool: (tool: Tool) => void;
  onClear: () => void;
  onUndo: () => void;
  canUndo: boolean;
  isFolded?: boolean;
  onFoldChange?: (folded: boolean) => void;
  isProjectionMode?: boolean;
}

interface ToolItem {
  id: Tool;
  label: string;
  fullName: string;
  description: string;
  hint: string;
}

interface HoverTooltipState {
  title: string;
  iconTool?: Tool | 'UNDO' | 'CLEAR';
  iconText?: string;
  description: string;
  hint: string;
  top: number;
  left: number;
}

const TOOL_GROUPS: { name: string; tools: ToolItem[] }[] = [
  {
    name: 'Puntos',
    tools: [
      {
        id: 'MOVE',
        label: 'Mover',
        fullName: 'Elige y Mueve',
        description: 'Arrastra puntos libres o etiquetas, selecciona un objeto para cambiar su color o visibilidad, o desplaza la vista.',
        hint: 'Haz clic o arrastra sobre un objeto.'
      },
      {
        id: 'SELECT',
        label: 'Selec.',
        fullName: 'Seleccionar en Grupo',
        description: 'Dibuja un recuadro para seleccionar una figura completa y poder moverla, copiarla, pegarla o girarla.',
        hint: 'Arrastra para marcar el recuadro.'
      },
      {
        id: 'POINT',
        label: 'Punto',
        fullName: 'Punto',
        description: 'Crea un punto libre en el plano o un punto sujeto a una recta, segmento o circunferencia.',
        hint: 'Toca en el lienzo o sobre un objeto.'
      },
      {
        id: 'MIDPOINT',
        label: 'Medio',
        fullName: 'Medio o Centro',
        description: 'Crea el punto medio entre dos puntos, o el centro de un segmento, polígono o circunferencia.',
        hint: 'Selecciona 2 puntos o 1 objeto.'
      },
      {
        id: 'INTERSECT',
        label: 'Intersecc.',
        fullName: 'Intersección',
        description: 'Marca automáticamente los puntos donde se cruzan dos rectas, segmentos o circunferencias.',
        hint: 'Selecciona 2 objetos que se crucen.'
      },
    ]
  },
  {
    name: 'Rectas',
    tools: [
      {
        id: 'SEGMENT',
        label: 'Segmento',
        fullName: 'Segmento',
        description: 'Traza un segmento recto unido por dos puntos y muestra su longitud automáticamente.',
        hint: 'Selecciona o crea 2 puntos.'
      },
      {
        id: 'LINE',
        label: 'Recta',
        fullName: 'Recta',
        description: 'Traza una recta infinita que pasa por dos puntos seleccionados.',
        hint: 'Selecciona o crea 2 puntos.'
      },
      {
        id: 'RAY',
        label: 'Semirrecta',
        fullName: 'Semirrecta',
        description: 'Traza una semirrecta que nace en el primer punto y se extiende pasando por el segundo.',
        hint: 'Primero origen, luego punto de dirección.'
      },
      {
        id: 'PARALLEL',
        label: 'Paralela',
        fullName: 'Recta Paralela',
        description: 'Construye una recta paralela a otra recta o segmento que pasa por un punto dado.',
        hint: 'Selecciona un punto y la recta de referencia.'
      },
      {
        id: 'PERPENDICULAR',
        label: 'Perpend.',
        fullName: 'Recta Perpendicular',
        description: 'Construye una recta que forma 90° con otra recta o segmento y pasa por un punto.',
        hint: 'Selecciona un punto y la recta de referencia.'
      },
      {
        id: 'SEGMENT_FIXED',
        label: 'Long. Fija',
        fullName: 'Segmento de Longitud Fija',
        description: 'Crea un segmento con la medida exacta que indiques en unidades.',
        hint: 'Selecciona el punto inicial e ingresa la medida.'
      },
    ]
  },
  {
    name: 'Formas',
    tools: [
      {
        id: 'CIRCLE_TWO_POINTS',
        label: 'Círculo',
        fullName: 'Circunferencia (Centro y Punto)',
        description: 'Dibuja una circunferencia fijando primero el centro y luego un punto sobre su borde.',
        hint: 'Selecciona el centro y un punto del borde.'
      },
      {
        id: 'CIRCLE_FIXED_RADIUS',
        label: 'Radio Fijo',
        fullName: 'Circunferencia (Centro y Radio)',
        description: 'Dibuja una circunferencia indicando su centro y el valor exacto de su radio.',
        hint: 'Selecciona el centro e ingresa el radio.'
      },
      {
        id: 'POLYGON',
        label: 'Polígono',
        fullName: 'Polígono',
        description: 'Crea un triángulo u otro polígono cerrado uniendo vértices consecutivos.',
        hint: 'Marca vértices y cierra tocando el primero.'
      },
    ]
  },
  {
    name: 'Medir',
    tools: [
      {
        id: 'DISTANCE',
        label: 'Distancia',
        fullName: 'Distancia o Longitud',
        description: 'Muestra la distancia numérica entre dos puntos sin necesidad de dibujar un segmento.',
        hint: 'Selecciona 2 puntos.'
      },
      {
        id: 'ANGLE',
        label: 'Ángulo',
        fullName: 'Ángulo',
        description: 'Mide y dibuja el arco del ángulo formado por tres puntos (lateral, vértice, lateral).',
        hint: 'Selecciona 3 puntos; el segundo es el vértice.'
      },
      {
        id: 'ANGLE_FIXED',
        label: 'Amplitud',
        fullName: 'Ángulo de Amplitud Fija',
        description: 'Construye un ángulo con los grados exactos que indiques (horario o antihorario).',
        hint: 'Selecciona punto lateral y vértice.'
      },
    ]
  },
  {
    name: 'Editar',
    tools: [
      {
        id: 'VISIBILITY',
        label: 'Ocultar',
        fullName: 'Ocultar o Mostrar Objeto',
        description: 'Alterna la visibilidad de cualquier construcción sin borrarla ni romper sus dependencias.',
        hint: 'Toca un objeto para ocultarlo o mostrarlo.'
      },
      {
        id: 'DELETE',
        label: 'Borrar',
        fullName: 'Borrar Objeto',
        description: 'Elimina permanentemente el punto, recta, segmento, círculo o polígono seleccionado.',
        hint: 'Toca el objeto que deseas eliminar.'
      },
    ]
  }
];

const Toolbar: React.FC<ToolbarProps> = ({
  currentTool,
  setTool,
  onClear,
  onUndo,
  canUndo,
  isFolded: controlledFolded,
  onFoldChange,
  isProjectionMode = false,
}) => {
  const [internalFolded, setInternalFolded] = useState(false);
  const [tooltip, setTooltip] = useState<HoverTooltipState | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const isFolded = controlledFolded !== undefined ? controlledFolded : internalFolded;
  const widthPx = isProjectionMode ? 140 : 96;

  const setFolded = (next: boolean) => {
    setTooltip(null);
    if (controlledFolded === undefined) {
      setInternalFolded(next);
    }
    onFoldChange?.(next);
  };

  useEffect(() => {
    if (controlledFolded === undefined) {
      onFoldChange?.(internalFolded);
    }
  }, [controlledFolded, internalFolded, onFoldChange]);

  useEffect(() => {
    if (isFolded) setTooltip(null);
  }, [isFolded]);

  const showTooltipForElement = (
    e: React.PointerEvent<HTMLElement>,
    meta: { title: string; iconTool?: Tool | 'UNDO' | 'CLEAR'; iconText?: string; description: string; hint: string }
  ) => {
    if (e.pointerType !== 'mouse' || isFolded) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const tooltipHeight = isProjectionMode ? 175 : 145;
    const desiredTop = rect.top + rect.height / 2 - tooltipHeight / 2;
    const clampedTop = Math.max(12, Math.min(window.innerHeight - tooltipHeight - 12, desiredTop));
    setTooltip({
      ...meta,
      top: clampedTop,
      left: rect.right + 12,
    });
  };

  const hideTooltip = () => setTooltip(null);

  return (
    <>
      <div
        className="fixed left-0 top-0 bottom-0 z-50 transition-transform duration-300 flex"
        style={{
          transform: isFolded ? `translateX(-${widthPx}px)` : 'translateX(0)',
        }}
      >
        <div
          className="h-full bg-white/95 backdrop-blur-xl border-r border-slate-300 flex flex-col shadow-2xl transition-all duration-300"
          style={{ width: `${widthPx}px` }}
        >
          <div
            ref={scrollContainerRef}
            onScroll={hideTooltip}
            className={`flex-1 overflow-y-auto no-scrollbar ${isProjectionMode ? 'py-5 px-2.5 space-y-5' : 'py-5 px-2 space-y-5'}`}
          >
            {TOOL_GROUPS.map((group) => (
              <div key={group.name} className="flex flex-col items-center gap-2">
                <span
                  className={`font-black uppercase text-slate-400 tracking-wide text-center border-b border-slate-200/80 w-full pb-1 ${
                    isProjectionMode ? 'text-[10px]' : 'text-[8.5px]'
                  }`}
                >
                  {group.name}
                </span>
                <div className="flex flex-col gap-1.5 w-full">
                  {group.tools.map((t) => {
                    const isActive = currentTool === t.id;
                    return (
                      <button
                        key={t.id}
                        onClick={() => {
                          setTool(t.id);
                          hideTooltip();
                        }}
                        onPointerDown={hideTooltip}
                        onPointerEnter={(e) =>
                          showTooltipForElement(e, {
                            title: t.fullName,
                            iconTool: t.id,
                            description: t.description,
                            hint: t.hint,
                          })
                        }
                        onPointerLeave={hideTooltip}
                        className={`flex flex-col items-center justify-center w-full rounded-xl transition-all active:scale-95 ${
                          isProjectionMode ? 'h-[72px] px-1' : 'h-[60px] px-1'
                        } ${
                          isActive
                            ? 'bg-blue-600 text-white shadow-md ring-2 ring-blue-300/60'
                            : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-blue-50 hover:border-blue-300'
                        }`}
                      >
                        <ToolIcon
                          tool={t.id}
                          tone={isActive ? 'active' : 'light'}
                          className={isProjectionMode ? 'w-8 h-8' : 'w-6 h-6'}
                        />
                        <span
                          className={`font-extrabold mt-1 uppercase text-center leading-tight tracking-tight ${
                            isProjectionMode ? 'text-[11px]' : 'text-[8.5px]'
                          }`}
                        >
                          {t.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className={`border-t border-slate-200 space-y-2 bg-slate-100/70 ${isProjectionMode ? 'p-2.5' : 'p-2'}`}>
            <button
              onClick={() => {
                onUndo();
                hideTooltip();
              }}
              onPointerDown={hideTooltip}
              disabled={!canUndo}
              onPointerEnter={(e) =>
                showTooltipForElement(e, {
                  title: 'Deshacer',
                  iconTool: 'UNDO',
                  description: 'Revierte la última acción o construcción realizada en el lienzo.',
                  hint: canUndo ? 'Clic para deshacer.' : 'No hay acciones para deshacer.',
                })
              }
              onPointerLeave={hideTooltip}
              className={`flex items-center justify-center gap-1.5 w-full rounded-xl font-bold uppercase transition-all ${
                isProjectionMode ? 'h-12 text-xs' : 'h-10 text-[9px]'
              } ${
                canUndo
                  ? 'bg-amber-100 text-amber-800 hover:bg-amber-200 active:scale-95'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <ToolIcon tool="UNDO" className={isProjectionMode ? 'w-5 h-5' : 'w-4 h-4'} />
              <span>Deshacer</span>
            </button>
            <button
              onClick={() => {
                onClear();
                hideTooltip();
              }}
              onPointerDown={hideTooltip}
              onPointerEnter={(e) =>
                showTooltipForElement(e, {
                  title: 'Limpiar Todo',
                  iconTool: 'CLEAR',
                  description: 'Borra todas las figuras del lienzo y restablece el zoom y la vista inicial.',
                  hint: 'Puedes recuperarlo con Deshacer.',
                })
              }
              onPointerLeave={hideTooltip}
              className={`flex items-center justify-center gap-1.5 w-full rounded-xl bg-red-100 text-red-700 hover:bg-red-200 font-bold uppercase transition-all active:scale-95 ${
                isProjectionMode ? 'h-12 text-xs' : 'h-10 text-[9px]'
              }`}
            >
              <ToolIcon tool="CLEAR" className={isProjectionMode ? 'w-5 h-5' : 'w-4 h-4'} />
              <span>Limpiar</span>
            </button>
          </div>
        </div>

        <div className="flex items-center h-full">
          <button
            onClick={() => setFolded(!isFolded)}
            onPointerEnter={(e) =>
              showTooltipForElement(e, {
                title: isFolded ? 'Mostrar Herramientas' : 'Ocultar Herramientas',
                iconText: isFolded ? '❯' : '❮',
                description: isFolded
                  ? 'Despliega la barra lateral de herramientas geométricas.'
                  : 'Pliega la barra lateral para ver el lienzo completo.',
                hint: 'Útil al proyectar en clase.',
              })
            }
            onPointerLeave={hideTooltip}
            className={`bg-white border border-slate-300 border-l-0 rounded-r-xl flex items-center justify-center shadow-lg hover:bg-slate-50 transition-all ${
              isProjectionMode ? 'h-24 w-8' : 'h-20 w-7'
            }`}
            aria-label={isFolded ? 'Mostrar herramientas' : 'Ocultar herramientas'}
          >
            <span
              className={`text-slate-500 font-bold transition-transform ${
                isProjectionMode ? 'text-base' : 'text-xs'
              } ${isFolded ? 'rotate-180' : ''}`}
            >
              ❮
            </span>
          </button>
        </div>
      </div>

      {tooltip && (
        <div
          className={`fixed z-[120] pointer-events-none bg-slate-900/95 text-white rounded-2xl shadow-2xl border border-white/20 backdrop-blur-md transition-opacity duration-150 ${
            isProjectionMode ? 'w-[300px] p-4' : 'w-[250px] p-3.5'
          }`}
          style={{ top: `${tooltip.top}px`, left: `${tooltip.left}px` }}
        >
          <div className="flex items-center gap-2.5 mb-2">
            <span
              className={`flex items-center justify-center rounded-xl bg-white/10 shrink-0 ${
                isProjectionMode ? 'w-11 h-11 text-xl' : 'w-9 h-9 text-base'
              }`}
            >
              {tooltip.iconTool ? (
                <ToolIcon
                  tool={tooltip.iconTool}
                  tone="dark"
                  className={isProjectionMode ? 'w-7 h-7' : 'w-6 h-6'}
                />
              ) : (
                tooltip.iconText
              )}
            </span>
            <div className={`font-black leading-tight text-white ${isProjectionMode ? 'text-lg' : 'text-sm'}`}>
              {tooltip.title}
            </div>
          </div>
          <p className={`text-slate-200 leading-snug ${isProjectionMode ? 'text-sm' : 'text-xs'}`}>
            {tooltip.description}
          </p>
          <div
            className={`mt-2.5 pt-2 border-t border-white/15 font-bold text-blue-300 uppercase tracking-wide ${
              isProjectionMode ? 'text-[11px]' : 'text-[10px]'
            }`}
          >
            {tooltip.hint}
          </div>
        </div>
      )}
    </>
  );
};

export default Toolbar;
