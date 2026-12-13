// Typen für die Kommunikation mit der KI (vgl. Modul 05, Abschnitt 2.1)

/**
 * Anbieterneutrales Nachrichtenformat der App. Die Umwandlung in das Format der
 * Google-Gemini-API passiert ausschließlich auf dem Server (api/ki.ts).
 * Die Rolle "system" setzt nur der Server; der Browser schickt "user"/"assistant".
 */
export type Rolle = 'system' | 'user' | 'assistant';

export interface Nachricht {
  role: Rolle;
  content: string;
}
