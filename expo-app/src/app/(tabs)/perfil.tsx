import { useState } from 'react';
import { Linking, Pressable, Share, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { useSnackbar } from '@/components/ui/snackbar';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { BACKUP_PART_LABELS, BACKUP_PARTS, backupDiff, exportBackup, parseBackup, previewBackup, type BackupPart } from '@/lib/backup';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { decryptBackup, encryptBackup, isEncryptedBackup } from '@/lib/backup-crypto';
import { credits, type Credit } from '@/lib/creditos';
import { UNITS } from '@/lib/directory';
import { useStore } from '@/lib/store';

function previewBackupCity(json: string): string {
  try {
    return String((JSON.parse(json) as { domicile?: { city?: string } }).domicile?.city ?? '');
  } catch {
    return '';
  }
}

function CreditList({ title, items }: { title: string; items: Credit[] }) {
  return (
    <View style={styles.list}>
      <ThemedText type="smallBold" accessibilityRole="header">
        {title}
      </ThemedText>
      {items.map((c) => (
        <ThemedText key={c.titulo} type="small" themeColor="textSecondary" accessibilityRole="link" onPress={() => Linking.openURL(c.url)}>
          {c.titulo}: {c.texto}
        </ThemedText>
      ))}
    </View>
  );
}

/** Créditos das imagens: fotos do STF (autor e licença), bandeiras dos partidos e dos estados. */
function CreditsCard({ style }: { style: object[] }) {
  const [open, setOpen] = useState(false);
  const c = open ? credits() : null;
  return (
    <View style={style}>
      <ThemedText type="smallBold" accessibilityRole="header">
        Créditos das imagens
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Fotos dos governadores, prefeitos, deputados estaduais e vereadores: Tribunal Superior Eleitoral (dados abertos de 2022 e 2024). Fotos dos deputados federais e senadores: Câmara dos Deputados e Senado Federal. Magistrados e conselheiros do Judiciário federal não têm vínculo partidário: no lugar do partido, o app mostra o estado onde nasceram quando conhecido (Wikidata).
      </ThemedText>
      <Button label={open ? 'Ocultar a lista' : 'Ver fotos e bandeiras'} variant="secondary" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} />
      {c ? (
        <>
          <CreditList title="Fotos dos ministros do STF (Wikimedia Commons)" items={c.stf} />
          <CreditList title="Fotos dos ministros do STJ (Wikimedia Commons)" items={c.stj} />
          <CreditList title="Fotos dos ministros do TST (Wikimedia Commons)" items={c.tst} />
          <CreditList title="Fotos dos ministros do TSE (Wikimedia Commons)" items={c.tse} />
          <CreditList title="Fotos dos ministros do STM (Wikimedia Commons)" items={c.stm} />
          <CreditList title="Fotos dos conselheiros do CNJ (Wikimedia Commons)" items={c.cnj} />
          <CreditList title="Bandeiras dos partidos (Wikimedia Commons, domínio público)" items={c.partidos} />
          <CreditList title="Bandeiras dos estados (Wikimedia Commons, domínio público)" items={c.estados} />
          <ThemedText type="small" themeColor="textSecondary">
            Nomes, logos e bandeiras de partidos podem ser marcas registradas dos respectivos partidos; aparecem aqui apenas para identificá-los.
          </ThemedText>
        </>
      ) : null}
    </View>
  );
}

export default function PerfilScreen() {
  const theme = useTheme();
  const snackbar = useSnackbar();
  const { state, storageError, retryStorage, purge, setDomicile, restore } = useStore();
  const [city, setCity] = useState(state.domicile.city);
  const [restoring, setRestoring] = useState(false);
  const [pasted, setPasted] = useState('');
  const [backupPass, setBackupPass] = useState('');
  const [opened, setOpened] = useState('');
  const preview = opened.trim() ? previewBackup(opened) : null;
  const [parts, setParts] = useState<BackupPart[]>([...BACKUP_PARTS]);
  const incoming = preview ? parseBackup(opened) : null;
  const diff = incoming ? backupDiff(state, incoming) : [];
  const openCopy = (text: string, password: string) => {
    const raw = text.trim();
    if (!raw) {
      setOpened('');
      return;
    }
    if (!isEncryptedBackup(raw)) {
      setOpened(raw);
      return;
    }
    if (!password) {
      setOpened('');
      return;
    }
    decryptBackup(raw, password)
      .then(setOpened)
      .catch(() => setOpened(''));
  };
  const [confirming, setConfirming] = useState(false);
  const card = [styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }];

  return (
    <Screen title="Perfil" subtitle="Privacidade e dados.">
      <View style={card}>
        <ThemedText type="smallBold" accessibilityRole="header">
          Seus dados ficam só neste aparelho
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          O Monitor Cidadão não tem servidor nem conta: a lista de políticos que você acompanha é guardada neste aparelho, e as consultas
          vão direto às APIs de Dados Abertos da Câmara dos Deputados e do Senado Federal.
        </ThemedText>
        <ThemedText type="small">
          Acompanhando agora: {state.politicians.length} {state.politicians.length === 1 ? 'político' : 'políticos'}.
        </ThemedText>
      </View>

      <View style={card}>
        <ThemedText type="smallBold" accessibilityRole="header">
          Onde você vota
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Define o estado e a cidade que o Painel e os gastos por Poder mostram primeiro. Fica só neste aparelho.
        </ThemedText>
        <View style={styles.row} accessibilityLabel="Estado">
          {UNITS.map((u) => {
            const on = state.domicile.state === u.uf;
            return (
              <Pressable
                key={u.uf}
                accessibilityRole="button"
                accessibilityLabel={u.name}
                accessibilityState={{ selected: on }}
                onPress={() => setDomicile(u.uf, city.trim())}
                style={[styles.chip, { backgroundColor: on ? theme.primaryContainer : theme.backgroundElement, borderColor: on ? theme.primary : theme.border }]}>
                <ThemedText type="small" style={{ color: on ? theme.primary : theme.text, fontWeight: on ? '700' : '400' }}>
                  {u.uf}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
        <TextInput
          accessibilityLabel="Cidade"
          placeholder="Cidade"
          placeholderTextColor={theme.textSecondary}
          value={city}
          onChangeText={setCity}
          onEndEditing={() => setDomicile(state.domicile.state, city.trim())}
          style={[styles.input, { color: theme.text, borderColor: theme.border }]}
        />
      </View>

      <View style={card}>
        <ThemedText type="smallBold" accessibilityRole="header">
          Cópia de segurança
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Gera um texto com os políticos que você acompanha, os alertas e as preferências, no mesmo formato da versão web. Uma senha de 8 caracteres ou mais cifra a cópia. Guarde onde quiser; nada é enviado a servidor.
        </ThemedText>
        <TextInput
          accessibilityLabel="Senha da cópia de segurança"
          placeholder="Senha (opcional, mínimo 8 caracteres)"
          placeholderTextColor={theme.textSecondary}
          value={backupPass}
          onChangeText={(value) => {
            setBackupPass(value);
            if (restoring) openCopy(pasted, value);
          }}
          secureTextEntry
          style={[styles.input, { color: theme.text, borderColor: theme.border }]}
        />
        <Button
          label="Compartilhar cópia"
          variant="secondary"
          onPress={() => {
            const plain = exportBackup(state);
            const send = (message: string) =>
              Share.share({ message, title: 'Cópia de segurança do Monitor Cidadão' }).catch(() => snackbar.show('Não foi possível compartilhar a cópia.'));
            if (!backupPass) {
              send(plain);
              return;
            }
            encryptBackup(plain, backupPass)
              .then(send)
              .catch((err: Error) => snackbar.show(err.message || 'Não foi possível cifrar a cópia.'));
          }}
        />
        {restoring ? (
          <View style={styles.list}>
            <Button
              label="Escolher arquivo"
              variant="secondary"
              onPress={async () => {
                try {
                  const picked = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain'], copyToCacheDirectory: true });
                  if (picked.canceled || !picked.assets?.[0]) return;
                  const asset = picked.assets[0];
                  if (asset.size != null && asset.size > 5_000_000) {
                    snackbar.show('O arquivo excede o limite de 5 MB.');
                    return;
                  }
                  const text = asset.file ? await asset.file.text() : await new File(asset.uri).text();
                  setPasted(text);
                  openCopy(text, backupPass);
                } catch {
                  snackbar.show('Não foi possível ler o arquivo.');
                }
              }}
            />
            <TextInput
              accessibilityLabel="Cole aqui o texto da cópia de segurança"
              placeholder="Cole aqui o texto da cópia"
              placeholderTextColor={theme.textSecondary}
              value={pasted}
              onChangeText={(value) => {
                setPasted(value);
                openCopy(value, backupPass);
              }}
              multiline
              style={[styles.input, styles.paste, { color: theme.text, borderColor: theme.border }]}
            />
            {pasted.trim() ? (
              preview ? (
                <View style={styles.list}>
                  <ThemedText type="small" accessibilityLiveRegion="polite">
                    Esta cópia tem {preview.politicians} acompanhados, {preview.alerts} alertas, {preview.saved} registros guardados, {preview.queries} consultas salvas e domicílio {preview.domicile}. Marque o que deve substituir. O que ficar desmarcado permanece como está neste aparelho.
                  </ThemedText>
                  {diff.map((line) => (
                    <ThemedText key={line.part} type="small" themeColor="textSecondary">
                      {line.text}
                    </ThemedText>
                  ))}
                  {BACKUP_PARTS.map((part) => {
                    const on = parts.includes(part);
                    return (
                      <Pressable
                        key={part}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: on }}
                        accessibilityLabel={BACKUP_PART_LABELS[part]}
                        onPress={() => setParts((cur) => (cur.includes(part) ? cur.filter((p) => p !== part) : [...cur, part]))}
                        style={styles.check}>
                        <ThemedText type="small">{on ? '☑' : '☐'} {BACKUP_PART_LABELS[part]}</ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <ThemedText type="small" accessibilityRole="alert">{isEncryptedBackup(pasted) ? 'Cópia cifrada: informe a senha correta.' : 'Esse texto não é uma cópia válida. Nada foi alterado.'}</ThemedText>
              )
            ) : null}
            <View style={styles.row}>
              <Button label="Cancelar" variant="secondary" onPress={() => { setRestoring(false); setPasted(''); setOpened(''); setParts([...BACKUP_PARTS]); }} />
              <Button
                label="Restaurar o que está marcado"
                variant="danger"
                disabled={!preview || !parts.length}
                onPress={() => {
                  const r = restore(opened, parts);
                  if (r.ok) {
                    setRestoring(false);
                    setPasted('');
                    setOpened('');
                    setParts([...BACKUP_PARTS]);
                    if (parts.includes('domicile')) setCity(previewBackupCity(opened));
                    snackbar.show('Cópia restaurada.');
                  } else snackbar.show(r.error);
                }}
              />
            </View>
          </View>
        ) : (
          <Button label="Restaurar de uma cópia" variant="secondary" onPress={() => { setParts([...BACKUP_PARTS]); setRestoring(true); }} />
        )}
      </View>

      <CreditsCard style={card} />

      {storageError ? (
        <View style={card}>
          <ThemedText type="smallBold" accessibilityRole="alert">Não foi possível {storageError === 'read' ? 'ler' : 'salvar'} os dados neste aparelho</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {storageError === 'read'
              ? 'Os dados anteriores foram preservados. Tente ler novamente antes de fazer alterações.'
              : 'Confira o espaço disponível. As alterações recentes podem não estar salvas.'}
          </ThemedText>
          <Button label="Tentar novamente" variant="secondary" onPress={async () => {
            if (await retryStorage()) snackbar.show('Armazenamento disponível novamente.');
            else snackbar.show('Ainda não foi possível acessar o armazenamento.');
          }} />
        </View>
      ) : null}

      <View style={card}>
        <ThemedText type="smallBold" accessibilityRole="header">
          Apagar meus dados
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Remove a lista de políticos, os alertas, a cidade escolhida, as preferências, o marco da última visita e as votações que o Comparador já mostrou neste aparelho. Não dá para desfazer.
        </ThemedText>
        {confirming ? (
          <View style={styles.row}>
            <Button label="Cancelar" variant="secondary" onPress={() => setConfirming(false)} />
            <Button
              label="Apagar tudo"
              variant="danger"
              onPress={async () => {
                if (await purge()) {
                  setConfirming(false);
                  snackbar.show('Dados apagados deste aparelho.');
                } else snackbar.show('Não foi possível apagar os dados deste aparelho.');
              }}
            />
          </View>
        ) : (
          <Button label="Apagar meus dados" variant="danger" onPress={() => setConfirming(true)} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: Spacing.three, gap: Spacing.two },
  row: { flexDirection: 'row', gap: Spacing.two, flexWrap: 'wrap' },
  list: { gap: Spacing.one },
  chip: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, paddingHorizontal: Spacing.two },
  input: { borderWidth: 1, borderRadius: 12, minHeight: 44, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, fontSize: 16 },
  paste: { minHeight: 120, textAlignVertical: 'top' },
  check: { minHeight: 44, justifyContent: 'center' },
});
