import { Download, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Translations } from '../i18n/translations';
import { IrrigationDecision, Language, TelemetryLogEntry } from '../types/agri';

interface HistoryViewProps {
  logs: TelemetryLogEntry[];
  onLogCurrent: () => void;
  t: Translations;
  lang: Language;
}

export function HistoryView({ logs, onLogCurrent, t, lang }: HistoryViewProps) {
  const [filterDecision, setFilterDecision] = useState<'ALL' | IrrigationDecision>('ALL');
  const [query, setQuery] = useState('');

  const filteredLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((entry) => {
      if (filterDecision !== 'ALL' && entry.decision !== filterDecision) return false;
      if (!q) return true;
      const note = (lang === 'fr' ? entry.noteFr : entry.noteEn).toLowerCase();
      return note.includes(q) || entry.timestamp.toLowerCase().includes(q) || entry.decision.toLowerCase().includes(q);
    });
  }, [logs, filterDecision, query, lang]);

  const handleExportCsv = () => {
    const header = [
      'timestamp',
      'crop_id',
      'soil_moisture_pct',
      'raw_adc',
      'air_temp_c',
      'air_humidity_pct',
      'decision',
      'confidence_pct',
      'valve_open',
      'note',
    ].join(',');

    const rows = filteredLogs.map((l) =>
      [
        `"${l.timestamp}"`,
        l.cropId,
        l.soilMoisture.toFixed(1),
        l.rawAdc,
        l.airTemp.toFixed(1),
        l.airHumidity.toFixed(0),
        l.decision,
        l.confidence.toFixed(1),
        l.valveOpen ? 'OPEN' : 'CLOSED',
        `"${(lang === 'fr' ? l.noteFr : l.noteEn).replace(/"/g, '""')}"`,
      ].join(',')
    );

    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'terranode_telemetry.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{t.historyView.title}</h1>
          <p className="text-sm text-slate-500 mt-1">{t.historyView.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onLogCurrent}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {t.historyView.logCurrent}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredLogs.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-45 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {t.historyView.exportCsv}
          </button>
        </div>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          {(
            [
              { id: 'ALL', label: t.historyView.filterAll },
              { id: IrrigationDecision.IRRIGATE, label: 'IRRIGATE' },
              { id: IrrigationDecision.STANDBY, label: 'STANDBY' },
              { id: IrrigationDecision.DEFER, label: 'DEFER' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilterDecision(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filterDecision === item.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.historyView.searchPlaceholder}
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-emerald-600"
          />
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {filteredLogs.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">{t.historyView.emptyTitle}</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">{t.historyView.emptyBody}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500">
                  <th className="py-2.5 px-4 whitespace-nowrap">{t.historyView.columns.timestamp}</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">{t.historyView.columns.moisture}</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">{t.historyView.columns.adc}</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">{t.historyView.columns.temp}</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">{t.historyView.columns.humidity}</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">{t.historyView.columns.decision}</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">{t.historyView.columns.confidence}</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">{t.historyView.columns.valve}</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">{t.historyView.columns.note}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredLogs.map((entry) => {
                  const decisionStyle =
                    entry.decision === IrrigationDecision.IRRIGATE
                      ? 'text-sky-700 font-semibold'
                      : entry.decision === IrrigationDecision.DEFER
                      ? 'text-amber-700 font-semibold'
                      : 'text-emerald-700 font-semibold';

                  const glyph =
                    entry.decision === IrrigationDecision.IRRIGATE
                      ? '●'
                      : entry.decision === IrrigationDecision.DEFER
                      ? '▲'
                      : '○';

                  return (
                    <tr key={entry.id} className="hover:bg-slate-50/80 transition-colors h-10">
                      <td className="py-2 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {entry.timestamp}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-900 font-medium">
                        {entry.soilMoisture.toFixed(1)}%
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-500">
                        {entry.rawAdc}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-900">
                        {entry.airTemp.toFixed(1)}°C
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600">
                        {entry.airHumidity.toFixed(0)}%
                      </td>
                      <td className={`py-2 px-4 font-mono whitespace-nowrap ${decisionStyle}`}>
                        {glyph} {entry.decision}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700">
                        {entry.confidence.toFixed(1)}%
                      </td>
                      <td className="py-2 px-3 font-mono whitespace-nowrap text-slate-700">
                        {entry.valveOpen ? (lang === 'fr' ? 'OUVERTE' : 'OPEN') : lang === 'fr' ? 'FERMÉE' : 'CLOSED'}
                      </td>
                      <td className="py-2 px-4 text-slate-600 max-w-xs truncate">
                        {lang === 'fr' ? entry.noteFr : entry.noteEn}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
