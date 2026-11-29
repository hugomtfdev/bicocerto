import { useState } from "react";
import { AccessibilityInfo, Image, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { supabase } from "../lib/supabase";
import { WORKER_DRAFT, WORKER_MEDIA_BUCKET, workerError, workerFetch, type WorkerPhoto } from "../lib/worker-form-draft";
import { ui } from "../lib/ui";

export async function preparePhoto(asset: ImagePicker.ImagePickerAsset) {
  const context = ImageManipulator.manipulate(asset.uri);
  const longest = Math.max(asset.width, asset.height);
  if (longest > 1600) {
    const scale = 1600 / longest;
    context.resize({ width: Math.max(1, Math.round(asset.width * scale)), height: Math.max(1, Math.round(asset.height * scale)) });
  }
  const rendered = await context.renderAsync();
  try {
    const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
    if (!saved.base64 || saved.base64.length > 2_796_204) throw new Error("Image too large");
    const bytes = atob(saved.base64);
    const payload = new Uint8Array(bytes.length);
    for (let index = 0; index < bytes.length; index++) payload[index] = bytes.charCodeAt(index);
    return payload;
  } finally {
    rendered.release();
    context.release();
  }
}

function PhotoAction({ title, label, disabled, onPress }: {
  title: string; label?: string; disabled?: boolean; onPress: () => void;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label ?? title} accessibilityState={{ disabled }}
    disabled={disabled} onPress={onPress} style={styles.action}>
    <Text style={styles.actionText}>{title}</Text>
  </Pressable>;
}

export default function WorkerPhotoFields({ accountId, media, selectedIds, onAdd, onRemove, onUndo, onBusy }: {
  accountId: string; media: WorkerPhoto[]; selectedIds: string[];
  onAdd: (photo: WorkerPhoto) => void; onRemove: (id: string) => void; onUndo: (id: string) => void;
  onBusy: (busy: boolean) => void;
}) {
  const [kind, setKind] = useState<WorkerPhoto["kind"]>("portfolio");
  const [asset, setAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploaded, setUploaded] = useState<string | null>(null);
  const [removed, setRemoved] = useState<WorkerPhoto | null>(null);

  function inform(message: string, isError = false) {
    if (isError) setError(message);
    else setFeedback(message);
    if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibilityWithOptions(message, { queue: true });
  }

  async function choose(camera: boolean) {
    setError("");
    setFeedback("");
    try {
      if (camera) {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          inform("Permita o acesso à câmera para tirar uma foto ou escolha uma da galeria.", true);
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.9, exif: false };
      const choice = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (choice.canceled || !choice.assets[0]) return;
      if (uploaded) void workerFetch(accountId, WORKER_DRAFT + "/media/" + uploaded, { method: "DELETE" }).catch(() => {});
      setUploaded(null);
      setAsset(choice.assets[0]);
      inform("Foto escolhida. Descreva a imagem para continuar.");
    } catch {
      inform("Não conseguimos abrir a foto. Tente escolher outra.", true);
    }
  }

  async function send() {
    setError("");
    setFeedback("");
    if (!asset || busy) return;
    if (description.trim().length < 2) {
      inform("Descreva a foto. Por exemplo, torneira da cozinha que eu instalei.", true);
      return;
    }
    if (kind === "portfolio" && media.filter(photo => photo.kind === "portfolio").length >= 4) {
      inform("Você já escolheu quatro fotos de trabalhos. Tire uma da lista para enviar outra.", true);
      return;
    }
    setBusy(true);
    onBusy(true);
    try {
      let id = uploaded;
      if (!id) {
        const payload = await preparePhoto(asset).catch(() => null);
        if (!payload || payload.byteLength > 2 * 1024 * 1024) {
          inform("Não conseguimos preparar esta foto. Escolha uma imagem de até 2 MB depois de reduzida.", true);
          return;
        }
        const reservation = await workerFetch<{ id: string; path: string; token: string }>(
          accountId, WORKER_DRAFT + "/media", {
            method: "POST", body: JSON.stringify({ kind, description, size: payload.byteLength }),
          });
        const { error: failure } = await supabase.storage.from(WORKER_MEDIA_BUCKET)
          .uploadToSignedUrl(reservation.path, reservation.token, payload.buffer, { contentType: "image/jpeg" });
        if (failure) {
          await workerFetch(accountId, WORKER_DRAFT + "/media/" + reservation.id, { method: "DELETE" }).catch(() => {});
          inform("Não foi possível enviar a foto. Confira a internet e tente de novo.", true);
          return;
        }
        id = reservation.id;
        setUploaded(id);
      }
      const photo = await workerFetch<WorkerPhoto>(accountId, WORKER_DRAFT + "/media/" + id + "/complete", { method: "POST" });
      onAdd(photo);
      setUploaded(null);
      setAsset(null);
      setDescription("");
      inform("Foto adicionada. Ela aparece no seu perfil depois que você salvar.");
    } catch (failure) {
      inform(workerError(failure), true);
    } finally {
      setBusy(false);
      onBusy(false);
    }
  }

  return <View style={styles.group}>
    <Text style={styles.text}>Adicionar fotos é opcional. Confira se a imagem está pronta para ficar no seu perfil público.</Text>
    {selectedIds.map(id => {
      const photo = media.find(item => item.id === id);
      return <View style={ui.card} key={id}>
        {photo?.url && <Image accessible accessibilityRole="image" accessibilityLabel={photo.description}
          style={styles.preview} source={{ uri: photo.url }} />}
        <Text style={styles.text}>{photo?.kind === "avatar" ? "Foto do perfil" : "Foto de um trabalho"}</Text>
        <Text style={styles.text}>{photo?.description ?? "Foto indisponível"}</Text>
        <PhotoAction title="Remover foto" label={"Remover foto: " + (photo?.description ?? "foto indisponível")} disabled={busy}
          onPress={() => { onRemove(id); setRemoved(photo ?? null); inform("Foto retirada da lista."); }} />
      </View>;
    })}
    {removed && !selectedIds.includes(removed.id) && <PhotoAction title="Desfazer remoção" onPress={() => {
      if ((removed.kind === "avatar" && media.some(photo => photo.kind === "avatar")) ||
        (removed.kind === "portfolio" && media.filter(photo => photo.kind === "portfolio").length >= 4)) {
        inform("Tire uma foto da lista antes de colocar esta de volta.", true);
        return;
      }
      onUndo(removed.id);
      setRemoved(null);
      inform("Foto colocada de volta.");
    }} />}
    <Text accessibilityRole="header" style={ui.rotulo}>Onde a foto vai aparecer (opcional)</Text>
    <Text style={styles.text}>Por exemplo, escolha uma foto de um trabalho que você fez.</Text>
    {(["portfolio", "avatar"] as const).map(option => <Pressable key={option} accessibilityRole="radio"
      accessibilityState={{ checked: kind === option, disabled: busy || Boolean(uploaded) }}
      disabled={busy || Boolean(uploaded)} onPress={() => setKind(option)} style={[styles.action, kind === option && ui.selecionado]}>
      <Text style={styles.text}>{kind === option ? "✓  " : ""}{option === "portfolio" ? "Foto de um trabalho" : "Foto do perfil"}</Text>
    </Pressable>)}
    <PhotoAction title="Tirar foto" disabled={busy} onPress={() => void choose(true)} />
    <PhotoAction title="Escolher foto" disabled={busy} onPress={() => void choose(false)} />
    {asset && <>
      <Image source={{ uri: asset.uri }} style={styles.preview} accessible accessibilityRole="image" accessibilityLabel="Foto escolhida" />
      <Text style={ui.rotulo}>Descrição da foto (obrigatória se enviar)</Text>
      <Text style={styles.text}>Por exemplo, torneira da cozinha que eu instalei.</Text>
      <TextInput accessibilityLabel="Descrição da foto" accessibilityHint="Por exemplo, torneira da cozinha que eu instalei."
        style={styles.field} maxLength={180} value={description} onChangeText={setDescription} editable={!busy && !uploaded} />
      <PhotoAction title={busy ? "Enviando foto…" : uploaded ? "Tentar salvar foto novamente" : "Adicionar foto"}
        disabled={busy} onPress={() => void send()} />
    </>}
    {error && <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={ui.erro}>{error}</Text>}
    {feedback && <Text accessibilityLiveRegion="polite" style={styles.text}>{feedback}</Text>}
  </View>;
}

const styles = StyleSheet.create({
  group: { gap: 10 },
  text: { fontSize: 16, color: "#1f2937" },
  action: { minHeight: 48, padding: 12, justifyContent: "center", borderWidth: 2, borderColor: "#0f4c5c", borderRadius: 10 },
  actionText: { fontSize: 16, fontWeight: "600", color: "#0f4c5c" },
  field: { ...ui.campo, borderWidth: 2, borderColor: "#52525b", minHeight: 48, fontSize: 16 },
  preview: { width: 112, height: 112, borderRadius: 8 },
});
