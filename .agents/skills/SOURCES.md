# Dış kaynaklı skiller

`eisa-*` skilleri bu projeye aittir. Aşağıdakiler dışarıdan alınmıştır.

| Skill | Kaynak | Commit | Lisans | Fark |
|---|---|---|---|---|
| `vue-testing-best-practices` | [vuejs-ai/skills](https://github.com/vuejs-ai/skills) | `198f0cd8f7f9c0a3d9b566ccc16de6677519ee78` | MIT (`LICENSE`) | Yok |
| `vercel-react-best-practices` | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) | `18e8440f8e9eebe072fe1617bf19af957e942a97` | MIT (`SKILL.md` başlığında) | Birleşik `REFERENCE` ve `README` alınmadı; kurallar `rules/` içinde |
| `frontend-design` | [anthropics/skills](https://github.com/anthropics/skills) | `719bc4d770751e89b8937629f83a2f87bcdef070` | Apache 2.0 (`LICENSE.txt`) | Yok |
| `emil-design-eng`, `improve-animations` | [emilkowalski/skills](https://github.com/emilkowalski/skills) | `3ee2f065beba5b627beba0217d79d17b9c2a8423` | MIT (`LICENSE`) | Yok. Örneklerdeki React ve Motion kodu Vue geçişlerine uyarlanır |

## Alınmayanlar

| Skill | Neden |
|---|---|
| `vue-best-practices` | TypeScript ister ve her işte dört referans okutur. Panel JavaScript kullanır. |
| `svelte-core-bestpractices` | Runes ister. Kiosk bileşenleri legacy söz dizimindedir. Runes geçişi planlanırsa yeniden değerlendirin. |
| `impeccable` | 2 MB'ın üzerindedir, kendi betiklerini çalıştırır ve kendi iş akışını dayatır. |

Güncellerken yeni sürümün farkını okuyun, ardından commit değerini değiştirin.
