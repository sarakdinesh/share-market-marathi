/**
 * मराठी (mr-IN) भाषांतर संग्रह: ॲपमधील सर्व इंटरफेस मजकूर इथेच.
 * नियम:
 *  - मराठी मजकूर देवनागरीत; Kite मध्ये दिसणारे ट्रेडिंग शब्द (Stop Loss, Strike Price…) इंग्रजीतच, आणि
 *    सगळीकडे एकाच स्पेलिंगने (शब्दकोशातील `term` प्रमाणे).
 *  - आकडे ₹512.50 आणि 09:15 असे ओळखीच्या अंकांत (placeholder formats पाहा: src/i18n/index.ts).
 */
import { common } from './common';
import { screens } from './screens';
import { setups } from './setups';
import { charts } from './charts';
import { tools } from './tools';
import { patterns } from './patterns';
import { eod } from './eod';
import { practical } from './practical';
import { earn } from './earn';
import { guides } from './guides';
import { edge } from './edge';
import { search } from './search';
import { learn2 } from './learn2';

export const mr = { ...common, ...screens, ...setups, ...charts, ...tools, ...patterns, ...eod, ...practical, ...earn, ...guides, ...edge, ...search, ...learn2 } as const;
