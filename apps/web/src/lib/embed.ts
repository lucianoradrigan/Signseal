import { createContext, useContext } from "react";
/** Dentro del test drive (I2.7) las prácticas se incrustan: sin pestañas de práctica. */
export const EmbedContext = createContext(false);
export const useEmbedded = () => useContext(EmbedContext);
