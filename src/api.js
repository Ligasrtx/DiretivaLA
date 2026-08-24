import { supabase } from './supabaseClient.js';

export const Eventos = {
  async listar() {
    const { data, error } = await supabase.from('eventos').select('*').order('data', { ascending: true });
    if (error) throw error;
    return data;
  },
  async criar(evento) {
    const { data, error } = await supabase.from('eventos').insert(evento).select().single();
    if (error) throw error;
    return data;
  },
  async atualizar(id, patch) {
    const { data, error } = await supabase.from('eventos').update(patch).eq('id', id).select().single();
    if (error) throw error;
    return data;
  },
  async remover(id) {
    const { error } = await supabase.from('eventos').delete().eq('id', id);
    if (error) throw error;
  },
};

export const Documentos = {
  async listar() {
    const { data, error } = await supabase.from('documentos').select('*').order('data_publicacao', { ascending: false });
    if (error) throw error;
    return data;
  },
  async criar(doc) {
    const { data, error } = await supabase.from('documentos').insert(doc).select().single();
    if (error) throw error;
    return data;
  },
  async remover(id, filePath) {
    const { error } = await supabase.from('documentos').delete().eq('id', id);
    if (error) throw error;
    if (filePath) await supabase.storage.from('documentos').remove([filePath]);
  },
  async upload(file) {
    const path = `${crypto.randomUUID()}-${file.name}`;
    const { error } = await supabase.storage.from('documentos').upload(path, file);
    if (error) throw error;
    return path;
  },
  urlPublica(path) {
    if (!path) return '#';
    return supabase.storage.from('documentos').getPublicUrl(path).data.publicUrl;
  },
};

export const Galeria = {
  async listar() {
    const { data, error } = await supabase.from('galeria').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    return data;
  },
  async criar(item) {
    const { data, error } = await supabase.from('galeria').insert(item).select().single();
    if (error) throw error;
    return data;
  },
  async remover(id, imagePath) {
    const { error } = await supabase.from('galeria').delete().eq('id', id);
    if (error) throw error;
    if (imagePath) await supabase.storage.from('galeria').remove([imagePath]);
  },
  async upload(file) {
    const path = `${crypto.randomUUID()}-${file.name}`;
    const { error } = await supabase.storage.from('galeria').upload(path, file);
    if (error) throw error;
    return path;
  },
  urlPublica(path) {
    if (!path) return null;
    return supabase.storage.from('galeria').getPublicUrl(path).data.publicUrl;
  },
};

export const MensagensContato = {
  /** honeypot: se vier preenchido, a chamada finge sucesso sem gravar nada (bot). */
  async enviar({ nome, email, semestre, assunto, mensagem, honeypot }) {
    if (honeypot) return;
    const { error } = await supabase.from('mensagens_contato').insert({ nome, email, semestre, assunto, mensagem });
    if (error) throw error;
  },
  async listar() {
    const { data, error } = await supabase.from('mensagens_contato').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    return data;
  },
  async marcarLida(id, lida = true) {
    const { error } = await supabase.from('mensagens_contato').update({ lida }).eq('id', id);
    if (error) throw error;
  },
  async remover(id) {
    const { error } = await supabase.from('mensagens_contato').delete().eq('id', id);
    if (error) throw error;
  },
};
