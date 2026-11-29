import { useState } from "react";
import { Image, Text, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { supabase } from "../lib/supabase";
import { POSTS, POST_MEDIA_BUCKET, postError, postFetch, type PostPhoto } from "../lib/service-posts";
import { ui } from "../lib/ui";
import { preparePhoto } from "./WorkerPhotoFields";
import { Field, Secondary } from "./WorkerProfileForm";

type PhotoChange = { photo: PostPhoto | null; revision: number };

export default function ServicePostPhotoFields({ postId, photos, onChange, onBusy }: {
  postId: string; photos: PostPhoto[];
  onChange: (photo: PostPhoto | null, revision: number, removed?: string) => void;
  onBusy: (busy: boolean) => void;
}) {
  const [asset, setAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [description, setDescription] = useState("");
  const [staged, setStaged] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const route = POSTS + "/" + postId + "/media";

  async function choose(camera: boolean) {
    setError(""); setNotice("");
    try {
      if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
        setError("Permita o acesso à câmera para tirar uma foto ou escolha uma da galeria.");
        return;
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.9, exif: false };
      const result = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled || !result.assets[0]) return;
      if (staged) void postFetch(route + "/" + staged, { method: "DELETE" }).catch(() => {});
      setStaged(null); setAsset(result.assets[0]);
      setNotice("Foto escolhida. Você pode escrever uma descrição curta.");
    } catch { setError("Não conseguimos abrir a foto. Escolha outra para continuar."); }
  }

  async function addPhoto() {
    if (!asset || busy) return;
    setBusy(true); onBusy(true); setError(""); setNotice("");
    try {
      let id = staged;
      if (!id) {
        const bytes = await preparePhoto(asset).catch(() => null);
        if (!bytes || bytes.byteLength > 2 * 1024 * 1024) {
          setError("Escolha uma imagem JPG ou PNG de até 2 MB depois de reduzida.");
          return;
        }
        const upload = await postFetch<{ id: string; path: string; token: string }>(route, {
          method: "POST", body: JSON.stringify({ description, size: bytes.byteLength }),
        });
        const { error: failed } = await supabase.storage.from(POST_MEDIA_BUCKET)
          .uploadToSignedUrl(upload.path, upload.token, bytes.buffer, { contentType: "image/jpeg" });
        if (failed) {
          await postFetch(route + "/" + upload.id, { method: "DELETE" }).catch(() => {});
          throw new Error("Image upload failed");
        }
        id = upload.id;
        setStaged(id);
      }
      const result = await postFetch<PhotoChange>(route + "/" + id + "/complete", { method: "POST" });
      onChange(result.photo, result.revision);
      setAsset(null); setDescription(""); setStaged(null); setNotice("Foto adicionada.");
    } catch (failure) { setError(postError(failure)); }
    finally { setBusy(false); onBusy(false); }
  }

  async function remove(id: string) {
    if (busy) return;
    setBusy(true); onBusy(true); setError(""); setNotice("");
    try {
      const result = await postFetch<PhotoChange>(route + "/" + id, { method: "DELETE" });
      onChange(null, result.revision, id); setNotice("Foto removida.");
    } catch (failure) { setError(postError(failure)); }
    finally { setBusy(false); onBusy(false); }
  }

  return <View style={ui.card}>
    <Text accessibilityRole="header" style={ui.rotulo}>Fotos (opcional)</Text>
    <Text style={{ fontSize: 16 }}>Escolha até três fotos do serviço. Confira se o que aparece na imagem pode ser visto por profissionais da região.</Text>
    {photos.map(photo => <View key={photo.id} style={ui.card}>
      {photo.url && <Image accessible accessibilityRole="image" accessibilityLabel={photo.description || "Foto do pedido"}
        source={{ uri: photo.url }} style={{ width: 100, height: 100, borderRadius: 8 }} />}
      {!busy && <Secondary label="Remover foto" onPress={() => void remove(photo.id)} />}
    </View>)}
    {!busy && photos.length < 3 && <>
      <Secondary label="Tirar foto" onPress={() => void choose(true)} />
      <Secondary label="Escolher foto" onPress={() => void choose(false)} />
    </>}
    {asset && <>
      <Image accessible accessibilityRole="image" accessibilityLabel="Foto escolhida" source={{ uri: asset.uri }}
        style={{ width: 100, height: 100, borderRadius: 8 }} />
      <Field title="Descrição da foto (opcional)" hint="Por exemplo, torneira com vazamento."
        maxLength={180} value={description} editable={!busy && !staged} onChangeText={setDescription} />
      {busy ? <Text accessibilityLiveRegion="polite">Enviando foto…</Text>
        : <Secondary label={staged ? "Tentar salvar foto novamente" : "Adicionar foto"} onPress={() => void addPhoto()} />}
    </>}
    {error && <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={ui.erro}>{error}</Text>}
    {notice && <Text accessibilityLiveRegion="polite" style={ui.rotulo}>{notice}</Text>}
  </View>;
}
