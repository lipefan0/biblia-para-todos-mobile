import AsyncStorage from '@react-native-async-storage/async-storage';

import { createStudyCache } from '@/lib/study-cache';

/** Cache único do aparelho (últimas ~30 explicações), usado pela folha de estudo. */
export const studyCache = createStudyCache(AsyncStorage);
