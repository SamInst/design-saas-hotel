import { useCallback, useEffect, useRef, useState } from 'react';
import { reservaApi, hospedagemApi } from '../../../services/api';
import { tr } from '../../../i18n';
import { normalizeReserva } from '../utils/reservaUtils';
import { ajusteParaRestaurar, corpoDesfazer, houveMovimento, mesmoValor } from '../utils/desfazer';
import { fmtBRL } from '../utils/formatters';

const PRAZO = 20000;

export function useDesfazerMovimento() {
  const origem = useRef(null);
  const [aviso, setAviso] = useState(null);
  const [pausado, pausar] = useState(false);

  const armar = useCallback((reserva) => {
    const alvo = reserva.status === 'confirmada' ? { id: reserva.id, completa: null } : null;
    origem.current = alvo;
    if (!alvo) return;
    hospedagemApi.buscarPorId(reserva.id)
      .then((h) => { if (origem.current === alvo && h) alvo.completa = normalizeReserva(h); })
      .catch(() => {});
  }, []);
  const desarmar = useCallback(() => { origem.current = null; }, []);
  const observar = useCallback((nova) => {
    const antes = origem.current?.completa;
    if (!antes || antes.id !== nova.id || !houveMovimento(antes, nova)) return;
    origem.current = null;
    setAviso({ antes, depois: nova, fase: 'pronto', erro: null });
  }, []);
  const fechar = useCallback(() => { setAviso(null); pausar(false); }, []);

  const desfazer = async (checkoutCategoria, aoRestaurar) => {
    const { antes } = aviso;
    const mudar = (mudancas) => setAviso((a) => (!a || a.antes === antes ? { ...aviso, ...mudancas } : a));
    mudar({ fase: 'desfazendo', erro: null });
    try {
      await reservaApi.editar(antes.id, corpoDesfazer(antes, checkoutCategoria));
      let atual = normalizeReserva(await hospedagemApi.buscarPorId(antes.id));
      const ajuste = ajusteParaRestaurar(antes, atual);
      if (ajuste) {
        await hospedagemApi.gerenciarPreco(antes.id, ajuste);
        atual = normalizeReserva(await hospedagemApi.buscarPorId(antes.id));
      }
      aoRestaurar(atual);
      if (!mesmoValor(atual.valorTotal, antes.valorTotal)) {
        mudar({ fase: 'parcial', erro: tr('Apartamento e datas voltaram, mas o valor ficou {{novo}} (antes {{antigo}}). Ajuste em "Editar preços".', { novo: fmtBRL(atual.valorTotal), antigo: fmtBRL(antes.valorTotal) }) });
        return;
      }
      mudar({ fase: 'desfeito', erro: null });
    } catch (e) {
      mudar({ fase: 'falhou', erro: tr('Não foi possível desfazer: {{motivo}}', { motivo: e?.message ?? tr('erro desconhecido') }) });
    }
  };

  useEffect(() => {
    const fase = aviso?.fase;
    if (pausado || (fase !== 'pronto' && fase !== 'desfeito')) return undefined;
    const id = setTimeout(fechar, fase === 'pronto' ? PRAZO : 4000);
    return () => clearTimeout(id);
  }, [aviso, fechar, pausado]);

  return { aviso, armar, desarmar, observar, desfazer, fechar, pausar };
}
