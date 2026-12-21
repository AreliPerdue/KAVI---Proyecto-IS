import { registerWidgetTaskHandler } from 'react-native-android-widget';

import { widgetTaskHandler } from '@/widgets/task-handler';

/** Android: los widgets de la pantalla de inicio (spec 04, RF-C21; T355) se atienden aunque la app esté cerrada. */
registerWidgetTaskHandler(widgetTaskHandler);
