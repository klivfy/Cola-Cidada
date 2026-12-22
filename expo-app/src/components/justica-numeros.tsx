import { Linking, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { formatarIndicador, indicadores, JUSTICA_NUMEROS, rotuloBase, tribunalPorSigla } from '@/lib/justica-numeros';

/** Indicadores do Justiça em Números (CNJ) de um tribunal, ao lado da execução orçamentária. Descreve, não qualifica. */
export function JusticaNumeros({ sigla, comparaCom }: { sigla: string; comparaCom: string }) {
  const t = tribunalPorSigla(sigla);
  const linhas = indicadores(t);
  if (!t || !linhas.length) return null;
  const f = JUSTICA_NUMEROS.fonte;
  return (
    <View style={styles.box}>
      <ThemedText type="smallBold" accessibilityRole="header">Justiça em Números: {t.sigla}</ThemedText>
      {linhas.map((l) => (
        <View key={l.id} accessible accessibilityLabel={`${l.rotulo}: ${formatarIndicador(l)}`}>
          <ThemedText type="small" themeColor="textSecondary">{l.rotulo}</ThemedText>
          <ThemedText type="smallBold">{formatarIndicador(l)}</ThemedText>
        </View>
      ))}
      <ThemedText type="small" themeColor="textSecondary" accessibilityRole="link" onPress={() => Linking.openURL(f.url)}>
        Dados do CNJ, {rotuloBase(t)}, declarados pelo tribunal. A despesa total do CNJ e {comparaCom} usam recortes e períodos diferentes: não são o mesmo número. Toque para abrir a fonte.
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({ box: { gap: Spacing.one } });
