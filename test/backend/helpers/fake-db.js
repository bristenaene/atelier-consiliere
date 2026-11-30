// Bază de date falsă, încărcată din data/site.json, ca testele unitare să ruleze fără MySQL.
import { readFileSync } from 'node:fs';

export const loadSite = () => JSON.parse(readFileSync(new URL('../../../data/site.json', import.meta.url), 'utf8'));

export function createFakeDb({ healthy = true } = {}) {
    const site = loadSite();
    const interventii = new Map();
    return {
        site,
        interventii,
        async checkDatabase() {
            if (!healthy) throw new Error('db down');
        },
        async getSite() {
            if (!healthy) throw new Error('db down');
            return structuredClone(site);
        },
        async listMateriale(clasa) {
            return site.materiale.filter((m) => !clasa || m.clasa === clasa);
        },
        async getMaterial(id) {
            return site.materiale.find((m) => m.id === id) ?? null;
        },
        async getClase() {
            return site.clase;
        },
        async getClasa(id) {
            return site.clase[id] ?? null;
        },
        async saveInterventie(cerere, plan) {
            const id = interventii.size + 1;
            interventii.set(id, { id, plan, created_at: new Date().toISOString() });
            return id;
        },
        async getInterventie(id) {
            return interventii.get(id) ?? null;
        }
    };
}
