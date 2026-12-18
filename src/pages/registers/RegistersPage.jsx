import { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Search, Plus, User, Building2, Car,
  AlertCircle, Calendar,
  Users, Trash2, XCircle,
  ChevronLeft, ChevronRight as ChevRight,
  X, Contact, MapPin, CalendarDays, ArrowRight, BedDouble, Package, Moon, FileText,
  Check, LayoutDashboard, UserPlus, Sparkles, Mail, Download,
  Clock, ShieldCheck, Printer,
} from 'lucide-react';

import { Button }                   from '../../components/ui/Button';
import { Balao, BalaoAcoes, calendarStyles } from '../calendar/BookingCalendar';
import { Input, Select }            from '../../components/ui/Input';
import {
  Painel, Topo, Abas, Miolo, Pilha, Rodape, Titulo, Cartao, Linha, Par, Lado, Grade, CelulaAcao, Campo, Marcar,
  Botao, Redondo, Etiqueta, Busca, Item, Registro, MenuFiltro, Pessoa, Vazio, Opcoes,
}                                   from '../../components/ui/Vidro';
import { Notification }             from '../../components/ui/Notification';
import { cadastroApi, hospedagemApi, userStorage } from '../../services/api';
import { usePermissions }           from '../../hooks/usePermissions';
import iconWhatsapp from '../../assets/whatsapp.png';
import iconGmail    from '../../assets/gmail.png';
import icoPix           from '../../assets/pagamento/pix.png';
import icoCartao        from '../../assets/pagamento/cartao.png';
import icoDinheiro      from '../../assets/pagamento/dinheiro.png';
import icoTransferencia from '../../assets/pagamento/transferencia.png';
import icoLink          from '../../assets/pagamento/link.png';
import icoBoleto        from '../../assets/pagamento/boleto.png';
import icoOk            from '../../assets/pagamento/ok.webp';
// MOCK — campos que o back-end ainda não devolve. Ver registersMocks.js.
import {
  mockCategoria, mockVinculoEmpresa,
} from './registersMocks';

import styles from './RegistersPage.module.css';
import { tr } from '../../i18n';

// Teste: painel "Visão geral dos cadastros" desligado; os totais foram para a lista.
const MOSTRAR_VISAO_GERAL = false;

// ── Listas de veículos ────────────────────────────────────────
const TIPOS_VEICULO = [
  'Carro','Moto','Pickup','SUV','Van','Caminhão','Ônibus','Microônibus','Quadriciclo','Trator',
];

const MARCAS_POR_TIPO = {
  'Carro':       ['Fiat','Volkswagen','Chevrolet','Toyota','Hyundai','Honda','Jeep','Renault','Nissan','Ford','Peugeot','Citroën','BMW','Mercedes-Benz','Audi','Kia','Volvo','Subaru','Mazda','Mitsubishi','Suzuki','Land Rover','Jaguar','Porsche','Tesla','BYD','Chery','Troller','Alfa Romeo','Dodge'],
  'Moto':        ['Honda','Yamaha','Suzuki','Kawasaki','BMW','Ducati','Harley-Davidson','Royal Enfield','Triumph','KTM','Dafra','Shineray','Haojue','Kasinski','Hero'],
  'Pickup':      ['Fiat','Chevrolet','Ford','Toyota','Volkswagen','Renault','Nissan','Mitsubishi','Dodge','Ram','Mercedes-Benz'],
  'SUV':         ['Toyota','Hyundai','Jeep','Honda','Kia','BMW','Mercedes-Benz','Audi','Volvo','Land Rover','Ford','Chevrolet','Nissan','Renault','Mitsubishi','BYD','Peugeot','Citroën'],
  'Van':         ['Mercedes-Benz','Renault','Volkswagen','Ford','Fiat','Peugeot','Citroën','Toyota','Iveco'],
  'Caminhão':    ['Mercedes-Benz','Volvo','Scania','MAN','DAF','Iveco','Ford','Volkswagen','Renault','Agrale'],
  'Ônibus':      ['Mercedes-Benz','Volvo','Scania','MAN','Agrale'],
  'Microônibus': ['Mercedes-Benz','Volkswagen','Agrale','Iveco','Fiat'],
  'Quadriciclo': ['Honda','Yamaha','Kawasaki','Polaris','Can-Am','CF Moto'],
  'Trator':      ['John Deere','Massey Ferguson','New Holland','Valtra','Case','Agrale'],
};

const CORES_VEICULO = [
  'Branco','Preto','Prata','Cinza','Vermelho','Azul','Bege','Marrom','Verde',
  'Amarelo','Laranja','Vinho','Roxo','Dourado','Rosa',
];

const slugVeiculo = v => (v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, '-');
const byFileSlug  = mods => Object.fromEntries(
  Object.entries(mods).map(([path, url]) => [path.split('/').pop().replace(/\.\w+$/, ''), url]),
);
const IMGS_TIPO   = byFileSlug(import.meta.glob('../../assets/veiculos/tipos/*.png', { eager: true, import: 'default' }));
const tipoCanon   = t => TIPOS_VEICULO.find(x => slugVeiculo(x) === slugVeiculo(t)) ?? '';
const tipoEnum    = t => slugVeiculo(tipoCanon(t)).replace(/-/g, '').toUpperCase() || null;
const codigoCor   = c => { const i = CORES_VEICULO.findIndex(x => slugVeiculo(x) === slugVeiculo(c)); return i < 0 ? null : i + 1; };
const imgTipo     = (t, cod) => { const k = (tipoEnum(t) ?? 'CARRO').toLowerCase(); return IMGS_TIPO[cod ? `${k}-${cod}` : k] ?? IMGS_TIPO[k] ?? IMGS_TIPO.carro; };

// ── SearchableCombobox ────────────────────────────────────────
function SearchableCombobox({ value, onChange, options, placeholder, hasError = false }) {
  const [open, setOpen]   = useState(false);
  const [query, setQuery] = useState('');
  const [rect,  setRect]  = useState(null);
  const ref               = useRef(null);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filtered = query
    ? options.filter(o => o.toLowerCase().includes(query.toLowerCase()))
    : options;

  const handleInput = (e) => {
    setQuery(e.target.value);
    onChange(e.target.value);
    setRect(ref.current?.getBoundingClientRect());
    setOpen(true);
  };

  const handleSelect = (opt) => {
    onChange(opt);
    setQuery('');
    setOpen(false);
  };

  const handleFocus = () => {
    setQuery('');
    setRect(ref.current?.getBoundingClientRect());
    setOpen(true);
  };

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <input
        className={[styles.comboInput, hasError ? styles.inputErr : ''].join(' ')}
        value={open ? query : value}
        onChange={handleInput}
        onFocus={handleFocus}
        placeholder={placeholder}
        autoComplete="off"
      />
      {open && filtered.length > 0 && rect && createPortal(
        <div className={styles.comboDropdown} style={{
          position: 'fixed',
          top:  rect.bottom + 4,
          left: rect.left,
          width: rect.width,
          zIndex: 9999,
        }}>
          {filtered.map(opt => (
            <button key={opt} type="button" className={styles.comboItem}
              onMouseDown={() => handleSelect(opt)}>
              {opt}
            </button>
          ))}
        </div>,
        document.body
      )}
    </div>
  );
}

function useDecisao() {
  const [d, setD] = useState(null);
  const fechar = useCallback(() => setD(null), []);
  const pedir = (alvo, cfg) => {
    const el = alvo?.currentTarget ?? (alvo instanceof Element ? alvo : null);
    if (!el) { cfg.onConfirm(); return; }
    setD({ anchor: el, ...cfg });
  };
  const balao = d && (
    <Balao anchor={d.anchor} onClose={fechar}>
      <p className={calendarStyles.balaoMsg}>{d.mensagem}</p>
      <BalaoAcoes onCancelar={fechar} confirmar={d.confirmar ?? tr('Confirmar')} perigo={d.perigo}
        onConfirmar={() => { fechar(); d.onConfirm(); }} />
    </Balao>
  );
  return [pedir, balao];
}

// ── Máscaras ──────────────────────────────────────────────────
const maskCPF = v =>
  v.replace(/\D/g,'').slice(0,11)
   .replace(/(\d{3})(\d)/,'$1.$2')
   .replace(/(\d{3})(\d)/,'$1.$2')
   .replace(/(\d{3})(\d{1,2})$/,'$1-$2');

const maskCNPJ = v =>
  v.replace(/\D/g,'').slice(0,14)
   .replace(/(\d{2})(\d)/,'$1.$2')
   .replace(/(\d{3})(\d)/,'$1.$2')
   .replace(/(\d{3})(\d)/,'$1/$2')
   .replace(/(\d{4})(\d{1,2})$/,'$1-$2');

const maskPhone = v => {
  const n = v.replace(/\D/g,'').slice(0,11);
  if (n.length > 10) return n.replace(/(\d{2})(\d{5})(\d{0,4})/,'($1) $2-$3');
  return n.replace(/(\d{2})(\d{4})(\d{0,4})/,'($1) $2-$3');
};

const maskCEP   = v => v.replace(/\D/g,'').slice(0,8).replace(/(\d{5})(\d{1,3})$/,'$1-$2');
const maskDate  = v => {
  const n = v.replace(/\D/g,'').slice(0,8);
  if (n.length <= 2) return n;
  if (n.length <= 4) return `${n.slice(0,2)}/${n.slice(2)}`;
  return `${n.slice(0,2)}/${n.slice(2,4)}/${n.slice(4)}`;
};
// "dd/mm/aaaa" → Date (00:00) ou null quando incompleta/inexistente/no futuro
const parseDateBR = v => {
  const m = (v ?? '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const [dd, mm, yyyy] = [+m[1], +m[2], +m[3]];
  if (mm < 1 || mm > 12 || dd < 1 || yyyy < 1900) return null;
  const d = new Date(yyyy, mm - 1, dd);
  if (d.getDate() !== dd || d.getMonth() !== mm - 1) return null;   // 31/02 e afins
  const hoje = new Date(); hoje.setHours(0,0,0,0);
  if (d > hoje) return null;
  return d;
};
const fmtDateBR = d => (d instanceof Date && !isNaN(d) ? d.toLocaleDateString('pt-BR') : '');
const maskPlaca = v => v.replace(/[^A-Za-z0-9]/g,'').slice(0,7).toUpperCase();
const unmask    = v => (v ?? '').replace(/\D/g,'');

const up         = v => (v ?? '').toUpperCase().trim();
// nome digitado já sai em maiúsculas e sem acento, igual ao que vai para a API
const maskNome   = v => (v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
const cleanPlaca = v => (v ?? '').replace(/[^A-Za-z0-9]/g,'').toUpperCase();
// ABC1234 → ABC-1234 · ABC1D23 → ABC-1D23
const fmtPlaca   = v => { const c = cleanPlaca(v); return c.length > 3 ? `${c.slice(0, 3)}-${c.slice(3)}` : c; };

// ── Avatar helpers ────────────────────────────────────────────
const getInitials = (name) => {
  if (!name) return '?';
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0][0].toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
};

// ── Formatadores do painel de detalhe ─────────────────────────
const fmtBRL = (v) =>
  (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** 7 → "07"; de 10 para cima fica como está. */
const pad2 = (n) => String(n ?? 0).padStart(2, '0');

const MESES_CURTOS = [tr('Jan'),tr('Fev'),tr('Mar'),tr('Abr'),tr('Mai'),tr('Jun'),tr('Jul'),tr('Ago'),tr('Set'),tr('Out'),tr('Nov'),tr('Dez')];

/** Normaliza a data de registro (ISO ou dd/MM/yyyy, com ou sem hora) para yyyy-MM-dd. */
const toISODate = (reg) => {
  if (!reg) return '';
  const s = String(reg);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  if (/^\d{2}\/\d{2}\/\d{4}/.test(s)) {
    const [d, m, y] = s.slice(0, 10).split('/');
    return `${y}-${m}-${d}`;
  }
  return '';
};

/** "2021-04-18" → "18 Abr 2021" */
const fmtDataExtensa = (reg) => {
  const iso = toISODate(reg);
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${Number(d)} ${MESES_CURTOS[Number(m) - 1] ?? ''} ${y}`;
};

/** "18/04/2021 14:32" (ou ISO) → "14:32" */
const horaDe = (reg) => (String(reg ?? '').match(/[T ](\d{2}:\d{2})/) ?? [])[1] ?? '';

/** Cadastrado hoje — usado para o selo "Novo" na lista. */
const isNovo = (item) => {
  const t = new Date();
  const hoje = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  return toISODate(item?.data_hora_registro) === hoje;
};

/** "BRASIL" → "Brasileira"; outros países ficam com o próprio nome capitalizado. */
const nacionalidade = (pais) => {
  const p = (pais ?? '').trim();
  if (!p) return '';
  if (/^brasil$/i.test(p)) return tr('Brasileira');
  return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
};

const sexoLabel = (sexo) =>
  Number(sexo) === 1 ? tr('Masculino') : Number(sexo) === 2 ? tr('Feminino') : sexo ? tr('Outro') : '';

const catTomClass = (tom) => ({
  ouro:   styles.catOuro,
  prata:  styles.catPrata,
  bronze: styles.catBronze,
}[tom] ?? styles.catRegular);

// ── Smart search ──────────────────────────────────────────────
/** Dígitos da busca com a máscara de CPF (até 11) ou de CNPJ (12 a 14). */
const maskDocBusca = d => (d.length > 11 ? maskCNPJ(d) : maskCPF(d));

/**
 * Busca aceita só letras, números e espaços; se sobrar só número, aplica a máscara.
 * Hóspedes buscam por nome, CPF ou placa: ali o número para no CPF (11 dígitos) e a placa ganha o hífen.
 */
const limparBusca = (v, hospedes = false) => {
  const limpo = v.replace(/[^\p{L}\p{N} ]/gu, '').replace(/ {2,}/g, ' ').replace(/^ /, '');
  // começo de placa (3 letras + dígito) → ABC-1234 / ABC-1D23; o hífen é só visual
  if (hospedes && /^[A-Za-z]{3}\d[A-Za-z0-9]{0,3}$/.test(limpo)) return fmtPlaca(limpo);
  if (!/^\d+$/.test(limpo)) return limpo;
  return hospedes ? maskCPF(limpo) : maskDocBusca(limpo);
};

const buildSearchParams = raw => {
  const stripped = raw.replace(/[\s.,\-\/]/g,'').toUpperCase();
  if (!stripped) return {};
  if (/^[A-Z]{3}\d{4}$/.test(stripped) || /^[A-Z]{3}\d[A-Z]\d{2}$/.test(stripped)) return { placa: stripped };
  // só números → a máscara fica só na tela; o back recebe os dígitos
  if (/^\d+$/.test(stripped)) {
    if (stripped.length === 14) return { cnpj: stripped };
    return { termo: stripped };
  }
  return { termo: raw.trim().toUpperCase() };
};

const buildPessoaBody = (p, overrides = {}) => {
  const currentUser = userStorage.get();
  const titularId = p.titularId ?? p.titular?.id ?? null;
  // Backend espera dd/MM/yyyy
  const toApiDate = d => {
    if (!d) return '';
    if (d instanceof Date) {
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      return `${dd}/${mm}/${d.getFullYear()}`;
    }
    // já em dd/MM/yyyy
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(d)) return d;
    // yyyy-MM-dd → converte
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      const [y, m, day] = d.split('-');
      return `${day}/${m}/${y}`;
    }
    return d;
  };
  const rawNasc = toApiDate(p.dataNascimento ?? p.data_nascimento);
  const veiculos = (p.veiculos ?? p.veiculos_vinculados ?? []).map(v => ({
    ...(v.id ? { id: v.id } : {}),
    tipo: tipoEnum(v.tipo),
    codigo_cor: codigoCor(v.cor),
    modelo: up(v.modelo ?? ''), marca: up(v.marca ?? ''),
    ano: Number(v.ano) || 0,
    placa: cleanPlaca(v.placa),
    cor: up(v.cor ?? ''),
  }));
  return {
    nome:            up(p.nome).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' '),
    data_nascimento: rawNasc,
    cpf:             unmask(p.cpf),
    rg:              up(p.rg),
    email:           (p.email ?? '').trim() || null,
    profissao:       up(p.profissao),
    telefone:        unmask(p.telefone),
    pais:            up(p.pais) || 'BRASIL',
    estado:          up(p.estado),
    municipio:       up(p.municipio),
    endereco:        up(p.endereco),
    complemento:     up(p.complemento),
    cep:             unmask(p.cep),
    bairro:          up(p.bairro),
    sexo:            Number(p.sexo) || 1,
    // TODO parentesco: a coluna ainda não existe no back-end. Quando existir,
    // descomentar — o valor já é preenchido no formulário do dependente.
    // parentesco:   p.parentesco || null,
    numero:          up(p.numero),
    status:          p.status ?? 'ATIVO',
    titular:         titularId ? { id: titularId } : null,
    empresas:        (p.empresasVinculadas ?? p.empresas_vinculadas ?? []).map(e => ({ id: e.id })),
    veiculos,
    veiculos_vinculados: veiculos,
    funcionario:     { id: currentUser?.id },
    ...overrides,
  };
};

const dateFromApi = d => {
  if (!d) return '';
  const p = d.split('-');
  return `${(p[2]??'').padStart(2,'0')}/${(p[1]??'').padStart(2,'0')}/${p[0]??''}`;
};

const validarCPF = cpf => {
  const n = cpf.replace(/\D/g,'');
  if (n.length !== 11 || /^(\d)\1{10}$/.test(n)) return false;
  let s = 0;
  for (let i = 0; i < 9; i++) s += parseInt(n[i]) * (10 - i);
  let r = (s * 10) % 11; if (r === 10 || r === 11) r = 0;
  if (r !== parseInt(n[9])) return false;
  s = 0;
  for (let i = 0; i < 10; i++) s += parseInt(n[i]) * (11 - i);
  r = (s * 10) % 11; if (r === 10 || r === 11) r = 0;
  return r === parseInt(n[10]);
};

const SEXO_OPTS = [
  { value: '',  label: tr('Selecione') },
  { value: '1', label: tr('Masculino') },
  { value: '2', label: tr('Feminino')  },
  { value: '3', label: tr('Outro')     },
];

/**
 * Parentesco do dependente com o titular. Campo opcional e, por enquanto, só
 * do front: o back-end ainda não tem a coluna, então buildPessoaBody não
 * manda esse valor (ver o TODO lá).
 */
const PARENTESCO_OPTS = [
  { value: '',          label: tr('Selecione')              },
  { value: 'CONJUGE',   label: tr('Cônjuge / Companheiro')  },
  { value: 'FILHO',     label: tr('Filho(a)')               },
  { value: 'ENTEADO',   label: tr('Enteado(a)')             },
  { value: 'PAI_MAE',   label: tr('Pai / Mãe')              },
  { value: 'IRMAO',     label: tr('Irmão / Irmã')           },
  { value: 'AVO',       label: tr('Avô / Avó')              },
  { value: 'NETO',      label: tr('Neto(a)')                },
  { value: 'TIO',       label: tr('Tio(a)')                 },
  { value: 'SOBRINHO',  label: tr('Sobrinho(a)')            },
  { value: 'PRIMO',     label: tr('Primo(a)')               },
  { value: 'AMIGO',     label: tr('Amigo(a)')               },
  { value: 'OUTRO',     label: tr('Outro')                  },
];
const parentescoLabel = (v) => PARENTESCO_OPTS.find(o => o.value === v && o.value)?.label ?? '—';

const blankVeiculo = () => ({ tipo:'', modelo:'', marca:'', ano:'', placa:'', cor:'' });

/** "Honda Civic" / "Civic" — o que aparece na linha da lista de veículos. */
const veiculoLabel = (v) => [v.marca, v.modelo].filter(Boolean).join(' ') || tr('Veículo');
/** "2024 · Preto" — os dados secundários da mesma linha. */
const veiculoSub = (v) => [v.ano, v.cor].filter(Boolean).join(' · ');

/** "12/03/1990" a partir do que o formulário guarda (Date ou string). */
const nascLabel = (d) => (d instanceof Date ? d.toLocaleDateString('pt-BR') : (d || '—'));

/**
 * Dependente marcado como "usar os dados do titular" só preencheu nome, CPF e
 * nascimento; contato e endereço vêm do titular na hora de salvar.
 */
// O email é único no back-end: o dependente nunca leva o mesmo email do titular,
// nem quando usa os dados dele — vai sem email (null no buildPessoaBody).
const comDadosDoTitular = (dep, titular) => {
  const mesmoEmail = (e) => (e ?? '').trim().toLowerCase() === (titular.email ?? '').trim().toLowerCase();
  if (dep.usarDadosTitular === false) return mesmoEmail(dep.email) ? { ...dep, email: '' } : dep;
  const { telefone, cep, pais, estado, municipio, bairro, endereco, numero, complemento } = titular;
  return { ...dep, telefone, email: '', cep, pais, estado, municipio, bairro, endereco, numero, complemento };
};
const blankPessoa  = () => ({
  nome:'', dataNascimento: null, cpf:'', rg:'', email:'', profissao:'',
  telefone:'', sexo:'', pais:'Brasil', estado:'', municipio:'',
  endereco:'', complemento:'', cep:'', bairro:'', numero:'',
  veiculos:[], status:'ATIVO', titularId: null, empresasVinculadas: [],
  parentesco:'',
});
const blankEmpresa = () => ({
  cnpj:'', razaoSocial:'', nomeFantasia:'', telefone:'', email:'',
  cep:'', endereco:'', bairro:'', complemento:'', numero:'',
  pais:'Brasil', estado:'', municipio:'', tipoEmpresa: 'CLIENTE',
});

const idadeDe = (d) => {
  if (!(d instanceof Date)) return null;
  const hoje = new Date();
  let anos = hoje.getFullYear() - d.getFullYear();
  if (hoje < new Date(hoje.getFullYear(), d.getMonth(), d.getDate())) anos--;
  return anos;
};

function ConfirmRow({ label, value }) {
  return value ? <Linha label={label}>{value}</Linha> : null;
}

function ConfirmPessoa({ pessoa, dependente, usaTitular, empresa, empresaNome }) {
  const idade = idadeDe(pessoa.dataNascimento);
  const nasc  = pessoa.dataNascimento
    ? `${nascLabel(pessoa.dataNascimento)}${idade != null ? ` ${tr('({{idade}} anos)', { idade })}` : ''}`
    : '';
  const local = [pessoa.municipio, pessoa.estado].filter(Boolean).join(', ');
  const veiculos = pessoa.veiculos ?? [];

  if (dependente && usaTitular) {
    return (
      <Cartao>
        <Par modelo="1fr"><Linha label={tr('Dependente')}>{pessoa.nome}</Linha></Par>
        <Par colunas={4}>
          <Linha label="CPF">{maskCPF(pessoa.cpf ?? '')}</Linha>
          <Linha label={tr('Nascimento')}>{nasc}</Linha>
          <Linha label={tr('Gênero')}>{sexoLabel(pessoa.sexo)}</Linha>
          <Linha label={tr('Parentesco')}>{pessoa.parentesco ? parentescoLabel(pessoa.parentesco) : ''}</Linha>
        </Par>
      </Cartao>
    );
  }

  return (
    <Pilha>
      <Cartao>
        <Par modelo="1fr"><Linha label={dependente ? tr('Dependente') : tr('Titular')}>{pessoa.nome}</Linha></Par>
        <Par colunas={3}>
        <ConfirmRow label="CPF" value={maskCPF(pessoa.cpf ?? '')} />
        <ConfirmRow label={tr('Nascimento')} value={nasc} />
        <ConfirmRow label="RG" value={pessoa.rg} />
        <ConfirmRow label={tr('Gênero')} value={sexoLabel(pessoa.sexo)} />
        {dependente && <ConfirmRow label={tr('Parentesco')} value={pessoa.parentesco ? parentescoLabel(pessoa.parentesco) : ''} />}
        {!usaTitular && <ConfirmRow label={tr('Telefone')} value={pessoa.telefone} />}
        {!usaTitular && <ConfirmRow label={tr('E-mail')} value={pessoa.email} />}
        </Par>
      </Cartao>
      {!usaTitular && (<>
        <Titulo>{tr('Endereço')}</Titulo>
        <Cartao>
        <Par colunas={3}>
          <ConfirmRow label={tr('Logradouro')} value={[pessoa.endereco, pessoa.numero].filter(Boolean).join(', ')} />
          <ConfirmRow label="CEP" value={pessoa.cep} />
          <ConfirmRow label={tr('Complemento')} value={pessoa.complemento} />
          <ConfirmRow label={tr('Bairro')} value={pessoa.bairro} />
          <ConfirmRow label={tr('Município')} value={local} />
          <ConfirmRow label={tr('País')} value={pessoa.pais} />
        </Par>
      </Cartao>
      </>)}
      {empresa && (<>
        <Titulo>{tr('Empresa')}</Titulo>
        <Cartao>
        <Par modelo="2fr 1fr">
            <Linha label={tr('Empresa')}>{empresaNome}</Linha>
            <Linha label="CNPJ">{maskCNPJ(empresa.cnpj ?? '')}</Linha>
          </Par>
      </Cartao>
      </>)}
      {veiculos.length > 0 && (<>
        <Titulo>{veiculos.length > 1 ? tr('Veículos') : tr('Veículo')}</Titulo>
        <Cartao>
          {veiculos.map((v, k) => (
            <Par key={k} colunas={5}>
              <Linha label={tr('Placa')}>{v.placa}</Linha>
              <Linha label={tr('Veículo')}>{veiculoLabel(v)}</Linha>
              <Linha label={tr('Tipo')}>{v.tipo}</Linha>
              <Linha label={tr('Cor')}>{v.cor}</Linha>
              <Linha label={tr('Ano')}>{v.ano}</Linha>
            </Par>
          ))}
        </Cartao>
      </>)}
    </Pilha>
  );
}

// ── Utilitários visuais ───────────────────────────────────────
// sexo 1 = masculino, 2 = feminino; sem sexo definido (ou "Outro") usa o avatar neutro

// ── Ícone do filtro ───────────────────────────────────────────
// SVG próprio (não vem do lucide); herda a cor do botão via currentColor.
function FilterIcon({ size = 16 }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 487 511.954"
      fill="currentColor" fillRule="evenodd" clipRule="evenodd"
      shapeRendering="geometricPrecision"
      aria-hidden="true" focusable="false"
    >
      <path fillRule="nonzero" d="M0 52.894h146.098a70.42 70.42 0 0118.388-32.26C177.18 7.874 194.783 0 214.13 0c19.37 0 36.95 7.874 49.645 20.569s20.569 30.275 20.569 49.644c0 19.348-7.874 36.95-20.569 49.645-12.76 12.673-30.319 20.569-49.645 20.569-19.282 0-36.884-7.896-49.579-20.569-8.79-8.812-15.29-19.936-18.453-32.326H0V52.894zm392.096 201.698a35.528 35.528 0 00-10.404-25.172 35.526 35.526 0 00-25.172-10.404 35.562 35.562 0 00-25.171 10.404c-6.413 6.369-10.404 15.334-10.404 25.172 0 9.837 3.991 18.802 10.382 25.193 6.391 6.391 15.356 10.382 25.193 10.382 9.837 0 18.802-3.991 25.193-10.382a35.728 35.728 0 0010.383-25.193zm14.069-49.645a70.26 70.26 0 0118.409 32.326h62.405v34.637h-62.405a70.366 70.366 0 01-18.409 32.326c-12.761 12.673-30.319 20.569-49.645 20.569-19.282 0-36.884-7.896-49.579-20.569-12.738-12.76-20.634-30.362-20.634-49.644 0-19.326 7.896-36.885 20.569-49.58 12.694-12.76 30.297-20.634 49.644-20.634 19.369 0 36.95 7.874 49.645 20.569zM260.11 271.91H0v-34.637h260.11v34.637zM67.007 424.421a70.414 70.414 0 0118.388-32.26c12.694-12.76 30.297-20.634 49.644-20.634 19.369 0 36.95 7.874 49.645 20.569 12.694 12.694 20.569 30.275 20.569 49.644 0 19.347-7.875 36.95-20.569 49.645-12.76 12.672-30.319 20.569-49.645 20.569-19.282 0-36.884-7.897-49.579-20.569-8.79-8.813-15.29-19.937-18.453-32.326H0v-34.638h67.007zm42.839-7.852c-6.391 6.369-10.382 15.334-10.382 25.171s3.991 18.802 10.382 25.193c6.391 6.391 15.356 10.383 25.193 10.383 9.838 0 18.803-3.992 25.193-10.383a35.728 35.728 0 0010.383-25.193 35.525 35.525 0 00-35.576-35.576 35.654 35.654 0 00-25.193 10.405zm121.603 7.852h255.508v34.638H231.449v-34.638zM188.937 45.042c-6.391 6.369-10.382 15.334-10.382 25.171 0 9.838 3.991 18.802 10.382 25.193 6.391 6.391 15.356 10.383 25.193 10.383 9.838 0 18.802-3.992 25.193-10.383a35.725 35.725 0 0010.383-25.193 35.524 35.524 0 00-35.576-35.575 35.653 35.653 0 00-25.193 10.404zm121.603 7.852H487v34.638H310.54V52.894z" />
    </svg>
  );
}

// ── Esqueletos de carregamento ────────────────────────────────
// Ocupam a forma do conteúdo que vem a seguir, em vez de um spinner solto.
const sk = (...extra) => [styles.sk, ...extra].join(' ');

function SkeletonLista({ linhas = 7 }) {
  return (
    <div role="status" aria-label={tr('Carregando cadastros')}>
      {Array.from({ length: linhas }, (_, i) => (
        <div key={i} className={styles.listItem} aria-hidden="true">
          <span className={sk(styles.skAvatar)} />
          <span className={styles.listItemBody}>
            <span className={sk(styles.skName)} style={{ width: `${62 + ((i * 13) % 26)}%` }} />
            <span className={sk(styles.skSub)} />
          </span>
        </div>
      ))}
    </div>
  );
}

function SkeletonPainel() {
  return (
    <div role="status" aria-label={tr('Carregando totais')}>
      <span className={sk(styles.skBarra)} style={{ marginBottom: 16 }} aria-hidden="true" />
      <div className={styles.statLine} aria-hidden="true">
        {Array.from({ length: 4 }, (_, i) => (
          <span key={i} className={styles.statItem}>
            <span className={sk(styles.skLabel)} style={{ width: 70 }} />
            <span className={sk(styles.skNumero)} style={{ width: 34 }} />
          </span>
        ))}
      </div>
    </div>
  );
}

function SkeletonHistorico({ linhas = 4 }) {
  return (
    <div className={styles.hScroll} role="status" aria-label={tr('Carregando hospedagens')}>
      <table className={styles.hTable} aria-hidden="true">
        <thead><tr>
          <th>{tr('Quarto')}</th><th>{tr('Período')}</th><th>{tr('Pessoas')}</th>
          <th>{tr('Diárias')}</th><th>{tr('Total')}</th><th>{tr('Status')}</th>
        </tr></thead>
        <tbody>
          {Array.from({ length: linhas }, (_, i) => (
            <tr key={i}>
              <td><span className={sk(styles.skCel)} style={{ width: 36 + ((i * 11) % 20) }} /></td>
              <td><span className={sk(styles.skCel)} style={{ width: 150 }} /></td>
              <td><span className={sk(styles.skCel)} style={{ width: 20 }} /></td>
              <td><span className={sk(styles.skCel)} style={{ width: 20 }} /></td>
              <td><span className={sk(styles.skCel)} style={{ width: 70 + ((i * 17) % 24) }} /></td>
              <td><span className={sk(styles.skPill)} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SkeletonVinculo({ linhas = 3 }) {
  return (
    <div role="status" aria-label={tr('Buscando')}>
      {Array.from({ length: linhas }, (_, i) => (
        <div key={i} className={styles.linkDropdownItem} aria-hidden="true">
          <span className={sk(styles.skAvatarXs)} />
          <span className={sk(styles.skName)} style={{ width: `${44 + ((i * 19) % 28)}%` }} />
          <span className={sk(styles.skDoc)} />
        </div>
      ))}
    </div>
  );
}

// ── Atalhos de contato (ícones do próprio projeto, em src/assets) ──
// O valor inteiro (ícone + texto) é o clique. Sem fundo em repouso; ao passar o
// mouse ganha uma sombra leve, para ficar claro que dá para acionar.
// ── Placa Mercosul em miniatura ───────────────────────────────
function PlacaMercosul({ placa }) {
  const txt = fmtPlaca(placa);
  if (!txt) return <span className={styles.vMeta}>—</span>;
  return (
    <span className={styles.placa} aria-label={tr('Placa {{txt}}', { txt })}>
      <span className={styles.placaBand}>
        <span className={styles.placaMerco} aria-hidden="true" />
        <span className={styles.placaPais}>{tr('BRASIL')}</span>
        <svg className={styles.placaFlag} viewBox="0 0 20 14" aria-hidden="true">
          <rect width="20" height="14" fill="#009b3a" />
          <path d="M10 1.6 18.2 7 10 12.4 1.8 7z" fill="#fedf00" />
          <circle cx="10" cy="7" r="3.1" fill="#002776" />
        </svg>
      </span>
      <span className={styles.placaNum}>{txt}</span>
    </span>
  );
}

// ── Campo rótulo/valor do painel de detalhe ───────────────────
// ── Histórico de hospedagem ───────────────────────────────────
// Status do back-end → rótulo e tom do selo na tabela.
const STATUS_HOSPEDAGEM = {
  RESERVA_SOLICITADA:                     { label: tr('Reserva solicitada'), tom: 'hStatusReserva' },
  RESERVA_ATIVA:                          { label: tr('Reservada'),          tom: 'hStatusReserva' },
  RESERVA_CANCELADA:                      { label: tr('Cancelada'),          tom: 'hStatusCancelada' },
  RESERVA_AUSENTE:                        { label: tr('Não compareceu'),     tom: 'hStatusCancelada' },
  PERNOITE_ATIVO:                         { label: tr('Em andamento'),       tom: 'hStatusAtiva' },
  PERNOITE_CANCELADO:                     { label: tr('Cancelada'),          tom: 'hStatusCancelada' },
  PERNOITE_FINALIZADO:                    { label: tr('Finalizada'),         tom: 'hStatusFinalizada' },
  PERNOITE_FINALIZADO_PAGAMENTO_PENDENTE: { label: tr('Pagamento pendente'), tom: 'hStatusPendente' },
  DAY_USE_SOLICITADO:                     { label: tr('Day use solicitado'), tom: 'hStatusReserva' },
  DAY_USE_ATIVO:                          { label: tr('Day use ativo'),      tom: 'hStatusAtiva' },
  DAY_USE_CANCELADO:                      { label: tr('Cancelada'),          tom: 'hStatusCancelada' },
  DAY_USE_FINALIZADO:                     { label: tr('Finalizada'),         tom: 'hStatusFinalizada' },
  DAY_USE_FINALIZADO_PAGAMENTO_PENDENTE:  { label: tr('Pagamento pendente'), tom: 'hStatusPendente' },
  DAY_USE_AUSENTE:                        { label: tr('Não compareceu'),     tom: 'hStatusCancelada' },
};
const statusHosp = (s) => STATUS_HOSPEDAGEM[s] ?? { label: s ?? '—', tom: 'hStatusFinalizada' };

/** "12/03/2025 14:00" → "12/03/2025" */
const soData = (dh) => (dh ?? '').slice(0, 10);
/** "12/03/2025 14:00" → "14:00" */
const soHora = (dh) => (dh ?? '').slice(11, 16);

/** Quartos por onde a hospedagem passou (troca de quarto no meio da estadia). */
/** "101 - Suíte Casal" — o número do quarto é o id, como no restante do sistema. */
const nomeQuarto = (q) => (q?.id ? [q.id, q.descricao].filter(Boolean).join(' – ') : '');

const quartosHosp = (h) => {
  const nomes = (h.diarias ?? []).map(d => nomeQuarto(d.quarto)).filter(Boolean);
  const unicos = [...new Set(nomes.length ? nomes : [nomeQuarto(h.quarto)].filter(Boolean))];
  return unicos.join(', ') || '—';
};

/** Quartos da hospedagem como objetos, sem repetir, na ordem das diárias. */
const quartosObjHosp = (h) => {
  const lista = (h.diarias ?? []).map(d => d.quarto).filter(q => q?.id);
  const base  = lista.length ? lista : [h.quarto].filter(q => q?.id);
  return base.filter((q, i) => base.findIndex(x => x.id === q.id) === i);
};

/** Relatório do histórico em CSV (";" e BOM, para o Excel abrir com acento). */
const exportarHistoricoCSV = (lista, nomeArquivo) => {
  const cel = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const num = (v) => (Number(v) || 0).toFixed(2).replace('.', ',');
  const linhas = [
    [tr('Quarto'), tr('Check-in'), tr('Check-out'), tr('Pessoas'), tr('Diárias'), tr('Consumo'), tr('Total'), tr('Pago'), tr('Pendente'), tr('Status')],
    ...lista.map(h => {
      const c = contasHosp(h);
      return [
        quartosHosp(h), h.data_hora_checkin, h.data_hora_checkout,
        (h.pessoas ?? []).length, h.quantidade_diarias ?? 0,
        num(c.consumo), num(c.total), num(c.pago), num(c.pendente),
        statusHosp(h.status).label,
      ];
    }),
  ];
  const csv  = '\uFEFF' + linhas.map(l => l.map(cel).join(';')).join('\r\n');
  const url  = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a    = document.createElement('a');
  a.href = url; a.download = nomeArquivo;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
};

// Consumo: `valor` é o preço unitário; a linha vale valor × quantidade.
const totalConsumo = (c) => (Number(c.valor) || 0) * (Number(c.quantidade) || 0);

/** Totais de uma hospedagem, pela mesma regra do resumo de grupo do back-end. */
const contasHosp = (h) => {
  const consumo = (h.consumos ?? []).filter(c => !c.cancelado).reduce((s, c) => s + totalConsumo(c), 0);
  const total   = (Number(h.valor_total) || 0) + consumo;
  const pago    = (h.pagamentos ?? [])
    .filter(p => !p.cancelado && (p.tipo_pagamento?.descricao ?? '').toUpperCase() !== 'PENDENTE')
    .reduce((s, p) => s + (Number(p.valor) || 0), 0);
  return { consumo, total, pago, pendente: Math.max(0, total - pago) };
};

function HistoricoCard({ tipo, id, embutido = false }) {
  const [registros, setRegistros] = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [erro,      setErro]      = useState(false);
  const [busca,     setBusca]     = useState('');
  const [aberta,    setAberta]    = useState(null);
  // voltando do detalhe: a lista entra deslizando da esquerda
  const [voltou,    setVoltou]    = useState(false);
  // filtro por status: guarda o rótulo, já que vários códigos viram o mesmo selo
  const [statusFiltro, setStatusFiltro] = useState('');
  const [menuStatus,   setMenuStatus]   = useState(false);
  const menuStatusRef = useRef(null);

  useEffect(() => {
    if (!menuStatus) return;
    const onDown = e => { if (menuStatusRef.current && !menuStatusRef.current.contains(e.target)) setMenuStatus(false); };
    const onKey  = e => { if (e.key === 'Escape') setMenuStatus(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuStatus]);

  useEffect(() => {
    if (!id) return;
    let vivo = true;
    setLoading(true); setErro(false); setBusca(''); setAberta(null); setVoltou(false); setStatusFiltro('');
    (tipo === 'empresa' ? hospedagemApi.buscarPorEmpresa(id) : hospedagemApi.buscarPorPessoa(id))
      .then(res => { if (vivo) setRegistros(Array.isArray(res) ? res : []); })
      .catch(() => { if (vivo) { setRegistros([]); setErro(true); } })
      .finally(() => { if (vivo) setLoading(false); });
    return () => { vivo = false; };
  }, [tipo, id]);


  // quarto, datas (dd/mm/aaaa ou só parte, como "03/2025") ou status
  const termo = busca.trim().toLowerCase();
  const filtrados = registros.filter(h =>
    (!statusFiltro || statusHosp(h.status).label === statusFiltro) &&
    (!termo || [quartosHosp(h), soData(h.data_hora_checkin), soData(h.data_hora_checkout), statusHosp(h.status).label]
      .some(v => String(v ?? '').toLowerCase().includes(termo))),
  );

  // só os status que aparecem no histórico, com a quantidade de cada um
  const qtdStatus = registros.reduce((m, h) => {
    const l = statusHosp(h.status).label;
    m[l] = (m[l] ?? 0) + 1;
    return m;
  }, {});

  const conteudo = aberta ? (
    <div className={styles.hSlideBox}>
      <HospedagemDetalhe hospedagem={aberta} onClose={() => { setAberta(null); setVoltou(true); }} />
    </div>
  ) : (
    <div className={[styles.hSlideBox, voltou ? styles.hVolta : ''].join(' ')}>
        {registros.length > 0 && (
          <div className={[styles.searchRow, styles.hBusca].join(' ')}>
            <div className={[styles.searchWrap, styles.hBuscaCampo].join(' ')}>
              <Search size={14} className={styles.searchIcon} />
              <Input
                value={busca}
                onChange={e => setBusca(e.target.value)}
                placeholder={tr('Buscar por quarto, data ou status...')}
                className={styles.searchInput}
                aria-label={tr('Buscar no histórico')}
              />
              {busca && (
                <button type="button" className={styles.searchClear} onClick={() => setBusca('')} aria-label={tr('Limpar busca')}>
                  <X size={14} />
                </button>
              )}
            </div>

            <div className={styles.filterWrap} ref={menuStatusRef}>
              <button type="button"
                className={[styles.filterBtn, statusFiltro ? styles.filterBtnOn : ''].join(' ')}
                onClick={() => setMenuStatus(v => !v)}
                aria-haspopup="menu" aria-expanded={menuStatus}
                title={tr('Filtrar por status — {{v0}}', { v0: statusFiltro || 'Todos' })}>
                <FilterIcon size={18} />
                {statusFiltro && <span className={styles.filterDot} />}
              </button>

              {menuStatus && (
                <div className={styles.filterMenu} role="menu">
                  <span className={styles.filterMenuLabel}>{tr('Status')}</span>
                  {[['', tr('Todos'), registros.length], ...Object.entries(qtdStatus).map(([l, q]) => [l, l, q])].map(([val, label, qtd]) => (
                    <button key={label} type="button" role="menuitem"
                      className={[styles.filterMenuItem, statusFiltro === val ? styles.filterMenuItemOn : ''].join(' ')}
                      onClick={() => { setStatusFiltro(val); setMenuStatus(false); }}>
                      <span>{label}<span className={styles.filterMenuQtd}> ({qtd})</span></span>
                      {statusFiltro === val && <Check size={14} />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <Button className={styles.btnSolid}
              onClick={() => exportarHistoricoCSV(filtrados, `historico-hospedagens-${tipo}-${id}.csv`)}
              disabled={filtrados.length === 0}
              title={tr('Exportar relatório das hospedagens listadas')}>
              <Download size={14} /> {tr('Exportar')}
            </Button>
          </div>
        )}

        {loading ? (
          <SkeletonHistorico />
        ) : erro ? (
          <div className={styles.empty}>
            <AlertCircle size={24} opacity={0.3} /><span>{tr('Não foi possível carregar o histórico.')}</span>
          </div>
        ) : registros.length === 0 ? (
          <div className={styles.empty}>
            <CalendarDays size={26} opacity={0.2} /><span>{tr('Nenhuma hospedagem registrada.')}</span>
          </div>
        ) : filtrados.length === 0 ? (
          <div className={styles.empty}>
            <AlertCircle size={24} opacity={0.3} /><span>{tr('Nenhuma hospedagem encontrada.')}</span>
          </div>
        ) : (
          <div className={styles.hScroll}>
            <table className={styles.hTable}>
              <thead><tr>
                <th>{tr('Quarto')}</th><th>{tr('Período')}</th><th>{tr('Pessoas')}</th>
                <th>{tr('Diárias')}</th><th>{tr('Total')}</th><th>{tr('Status')}</th><th aria-label={tr('Abrir')} />
              </tr></thead>
              <tbody>
                {filtrados.map(h => {
                  const st = statusHosp(h.status);
                  const qs = quartosObjHosp(h);
                  return (
                    <tr key={h.id} className={styles.hRow} tabIndex={0} role="button"
                      title={tr('Ver detalhes da hospedagem')}
                      onClick={() => setAberta(h)}
                      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setAberta(h); } }}>
                      <td>
                        <span className={styles.hQuartoCel}>
                          <span className={styles.hQuartoNum}><BedDouble size={14} /></span>
                          <span className={styles.hQuartoTxt}>
                            <span className={styles.hQuartoDesc}>
                              {qs.length > 1 ? tr('Quartos {{v0}}', { v0: qs.map(q => q.id).join(', ') }) : qs[0] ? tr('Quarto {{id}}', { id: qs[0].id }) : '—'}
                            </span>
                            {qs[0]?.descricao && <span className={styles.hQuartoSub}>{qs[0].descricao}</span>}
                          </span>
                        </span>
                      </td>
                      <td><span className={styles.hPeriodo}>{soData(h.data_hora_checkin)} <ArrowRight size={13} className={styles.hSeta} /> {soData(h.data_hora_checkout)}</span></td>
                      <td>{pad2((h.pessoas ?? []).length)}</td>
                      <td>{pad2(h.quantidade_diarias)}</td>
                      <td className={styles.hTotal}>{fmtBRL(contasHosp(h).total)}</td>
                      <td><span className={[styles.hStatus, styles.hStatusDot, styles[st.tom]].join(' ')}>{st.label}</span></td>
                      <td className={styles.hChevron}><ChevRight size={16} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
    </div>
  );

  // dentro da ficha do hóspede vira o conteúdo de uma aba, sem cartão próprio
  if (embutido) return conteudo;

  return (
    <section className={styles.dCard}>
      <h3 className={styles.dCardHead}>
        <CalendarDays size={16} />
        <span className={styles.dCardTitle}>{tr('Histórico de hospedagem')}</span>
      </h3>
      <div className={styles.dCardBody}>{conteudo}</div>
    </section>
  );
}

// ── Detalhe de uma hospedagem do histórico ────────────────────
/** "Reserva" / "Pernoite" / "Day use", pelo prefixo do status. */
const tipoHosp = (s) => (/^RESERVA/.test(s ?? '') ? tr('Reserva') : /^DAY_USE/.test(s ?? '') ? tr('Day use') : tr('Pernoite'));

/** "27/08/2026 12:00" → "27/08" */
const diaMes = (dh) => (dh ?? '').slice(0, 5);

/** "1 adulto", "2 adultos"; com criança, a descrição que o back-end já monta. */
const ocupacaoLabel = (d) => {
  const oc = d.ocupacao;
  if (oc?.descricao && /crian/i.test(oc.descricao)) return oc.descricao;
  const n = oc?.adultos ?? (d.pessoas ?? []).length;
  return n ? `${n} adulto${n !== 1 ? 's' : ''}` : '—';
};

// "27/06/2026 12:00" → Date (só o dia)
const dataBR = (dh) => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(dh ?? '');
  return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null;
};
const DIAS_SEM = [tr('dom'), tr('seg'), tr('ter'), tr('qua'), tr('qui'), tr('sex'), tr('sáb')];
const MESES_AB = [tr('jan.'), tr('fev.'), tr('mar.'), tr('abr.'), tr('mai.'), tr('jun.'), tr('jul.'), tr('ago.'), tr('set.'), tr('out.'), tr('nov.'), tr('dez.')];
/** "sáb 27/06/2026" */
const diaSemanaData = (dh) => { const d = dataBR(dh); return d ? `${DIAS_SEM[d.getDay()]} ${soData(dh)}` : '—'; };
/** "27 jun. 2026" */
const dataExtenso = (dh) => { const d = dataBR(dh); return d ? `${d.getDate()} ${MESES_AB[d.getMonth()]} ${d.getFullYear()}` : ''; };

const pagamentoValido = (p) => !p.cancelado && (p.tipo_pagamento?.descricao ?? '').toUpperCase() !== 'PENDENTE';

const iconePagamento = (desc) => {
  const d = (desc ?? '').toUpperCase();
  const src = d.includes('PIX') ? icoPix
    : /CART|CR[EÉ]DITO|D[EÉ]BITO/.test(d) ? icoCartao
    : /DINHEIRO|ESP[EÉ]CIE/.test(d) ? icoDinheiro
    : /TRANSFER|TED|DOC/.test(d) ? icoTransferencia
    : /LINK/.test(d) ? icoLink
    : icoBoleto;
  return <img src={src} alt="" draggable={false} />;
};

function RvSecao({ icon: Icon, titulo, extra, children }) {
  return (
    <section className={styles.rvSecao}>
      {titulo && (
        <div className={styles.rvSecaoHead}>
          <h4><Icon size={16} /> {titulo}</h4>
          {extra && <span className={styles.rvSecaoExtra}>{extra}</span>}
        </div>
      )}
      {children}
    </section>
  );
}

/** Resumo em texto, para o "Baixar resumo". */
const resumoTexto = (h, contas) => {
  const linhas = [
    tr('{{tipo}} DE HOSPEDAGEM — {{status}}', { tipo: tipoHosp(h.status).toUpperCase(), status: statusHosp(h.status).label }),
    tr('Quarto(s): {{quartos}}', { quartos: quartosHosp(h) }),
    tr('Check-in: {{ci}}   Check-out: {{co}}   Diárias: {{n}}', { ci: h.data_hora_checkin ?? '—', co: h.data_hora_checkout ?? '—', n: h.quantidade_diarias ?? 0 }),
    '',
    tr('Hóspedes:'),
    ...(h.pessoas ?? []).map(p => tr('  - {{nome}}{{v1}}  CPF {{v2}}', { nome: p.nome, v1: p.titular ? ` (${tr('titular')})` : '', v2: maskCPF(p.cpf ?? '') })),
    '',
    tr('Diárias:'),
    ...(h.diarias ?? []).map(d => `  ${pad2(d.numero)}  ${nomeQuarto(d.quarto)}  ${diaMes(d.checkin)} → ${diaMes(d.checkout)}  ${fmtBRL(d.valor)}`),
    ...((h.consumos ?? []).length ? ['', tr('Consumo:'), ...h.consumos.map(c => `  ${c.item?.descricao ?? '—'} x${c.quantidade}  ${fmtBRL(totalConsumo(c))}${c.cancelado ? ` (${tr('cancelado')})` : ''}`)] : []),
    '',
    tr('Pagamentos:'),
    ...(h.pagamentos ?? []).map(p => `  ${p.tipo_pagamento?.descricao ?? '—'}  ${p.data_hora_registro ?? ''}  ${p.nome_pagador ?? ''}  ${fmtBRL(p.valor)}${p.cancelado ? ` (${tr('cancelado')})` : ''}`),
    '',
    `${tr('Hospedagem:')} ${fmtBRL(h.valor_total)}`,
    `${tr('Consumo:')}    ${fmtBRL(contas.consumo)}`,
    `${tr('Total:')}      ${fmtBRL(contas.total)}`,
    `${tr('Pago:')}       ${fmtBRL(contas.pago)}`,
    `${tr('Pendente:')}   ${fmtBRL(contas.pendente)}`,
  ];
  return linhas.join('\r\n');
};

function HospedagemDetalhe({ hospedagem: h, onClose }) {
  const conteudoRef = useRef(null);
  if (!h) return null;
  const st     = statusHosp(h.status);
  const contas = contasHosp(h);
  const pessoas    = [...(h.pessoas ?? [])].sort((a, b) => Number(!!b.titular) - Number(!!a.titular));
  const diarias    = [...(h.diarias ?? [])].sort((a, b) => (a.numero ?? 0) - (b.numero ?? 0));
  const consumos   = h.consumos ?? [];
  const pagamentos = h.pagamentos ?? [];
  const qs         = quartosObjHosp(h);
  const recebidos  = pagamentos.filter(pagamentoValido).length;
  const quitado    = contas.pendente <= 0;
  const nDiarias = Number(h.quantidade_diarias) || 0;

  const baixarResumo = () => {
    const url = URL.createObjectURL(new Blob(['\uFEFF' + resumoTexto(h, contas)], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = `resumo-hospedagem-${h.id}.txt`;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  };

  // abre só o conteúdo do modal numa janela própria, com os mesmos estilos
  const imprimir = () => {
    const w = window.open('', '_blank', 'width=1000,height=800');
    if (!w || !conteudoRef.current) return;
    const css = [...document.querySelectorAll('style, link[rel="stylesheet"]')].map(n => n.outerHTML).join('');
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Hospedagem ${h.id}</title>${css}
      <style>body{margin:0;background:#fff}[data-noprint]{display:none!important}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style>
      </head><body><div class="${styles.page}">${conteudoRef.current.outerHTML}</div></body></html>`);
    w.document.close();
    w.onload = () => { w.focus(); w.print(); };
  };

  return (
    <div className={[styles.rv, styles.rvInline].join(' ')} ref={conteudoRef}>

      {/* Cabeçalho */}
      <header className={styles.rvHead}>
        <div className={styles.rvHeadQuarto}>
          <div className={styles.rvTituloLinha}>
            <button type="button" className={styles.rvVoltar} onClick={onClose}
              aria-label={tr('Voltar ao histórico')} title={tr('Voltar ao histórico')} data-noprint>
              <ChevronLeft size={20} />
            </button>
            <h3 className={styles.rvTitulo}>
              {qs.length > 1 ? tr('Quartos {{v0}}', { v0: qs.map(q => pad2(q.id)).join(', ') }) : tr('Quarto {{v0}}', { v0: qs[0] ? pad2(qs[0].id) : '—' })}
            </h3>
            <span className={[styles.hStatus, styles.hStatusDot, styles.rvStatus, styles[st.tom]].join(' ')}>{st.label}</span>
          </div>
        </div>

        {/* período: check-in → check-out; em espaço estreito vira um quadro próprio */}
        <div className={styles.rvPeriodo}>
          <div className={styles.rvPerEntrada}>
            <CalendarDays size={20} className={styles.rvPerIcone} />
            <div className={styles.rvPerData}>
              <p className={styles.rvPerDia}>{diaSemanaData(h.data_hora_checkin)}</p>
              <p className={styles.rvPerHora}>{tr('Check-in')} <b>{soHora(h.data_hora_checkin) || '—'}</b></p>
            </div>
          </div>
          <ArrowRight size={18} className={styles.rvPerSeta} />
          <div className={[styles.rvPerData, styles.rvPerSaida].join(' ')}>
            <p className={styles.rvPerDia}>{diaSemanaData(h.data_hora_checkout)}</p>
            <p className={styles.rvPerHora}>{tr('Check-out')} <b>{soHora(h.data_hora_checkout) || '—'}</b></p>
          </div>
          <div className={[styles.rvPerData, styles.rvPerDiarias].join(' ')}>
            <p className={styles.rvPerDia}>{pad2(nDiarias)}</p>
            <p className={styles.rvPerHora}>{tr('Diária')}{nDiarias !== 1 ? 's' : ''}</p>
          </div>
        </div>
      </header>

        <div className={styles.rvMain}>

          <RvSecao icon={Users}>
            {pessoas.length === 0 ? <p className={styles.rvVazio}>{tr('Nenhum hóspede informado.')}</p> : (
              <ul className={styles.rvPessoas}>
                {pessoas.map(p => (
                  <li key={p.id}>
                    <span className={styles.rvIniciais}>{getInitials(p.nome)}</span>
                    <div className={styles.rvPessoaTxt}>
                      <p className={styles.rvPessoaNome}>
                        {p.nome}
                        {p.titular && <span className={styles.rvTag}>{tr('Titular')}</span>}
                      </p>
                      <p className={styles.rvPessoaSub}>{tr('CPF')} {maskCPF(p.cpf ?? '') || '—'}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </RvSecao>

          {diarias.length > 0 && (
            <RvSecao icon={Moon}>
              <div className={styles.hScroll}>
                <table className={styles.rvTable}>
                  <thead><tr><th>{tr('Nº / Quarto')}</th><th>{tr('Período')}</th><th>{tr('Ocupação')}</th><th className={styles.rvDir}>{tr('Valor')}</th></tr></thead>
                  <tbody>
                    {diarias.map(d => (
                      <tr key={d.id}>
                        <td>
                          <span className={styles.rvQuartoCel}>
                            <span className={styles.rvNumBox}>{d.quarto?.id ? pad2(d.quarto.id) : '—'}</span>
                            <span>
                              <span className={styles.rvCelTit}>{d.quarto?.descricao || tr('Quarto {{v0}}', { v0: d.quarto?.id ?? '—' })}</span>
                              <span className={styles.rvCelSub}>{tr('Diária')} {pad2(d.numero)}</span>
                            </span>
                          </span>
                        </td>
                        <td>{diaMes(d.checkin)} → {diaMes(d.checkout)}</td>
                        <td>
                          {ocupacaoLabel(d)}
                          {d.meia_diaria && <span className={styles.rvTag}>{tr('Meia diária')}</span>}
                          {d.sazonalidade?.descricao && <span className={styles.rvTag}>{d.sazonalidade.descricao}</span>}
                        </td>
                        <td className={[styles.rvDir, styles.rvForte].join(' ')}>{fmtBRL(d.valor)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </RvSecao>
          )}

          {/* consumo sempre aparece, logo abaixo das diárias */}
          <RvSecao icon={Package}>
            <div className={styles.hScroll}>
              <table className={styles.rvTable}>
                <thead><tr><th>{tr('Consumo')}</th><th>{tr('Qtd.')}</th><th>{tr('Data')}</th><th className={styles.rvDir}>{tr('Total')}</th></tr></thead>
                <tbody>
                  {consumos.length === 0 && (
                    <tr><td colSpan={4} className={styles.rvTdVazio}>{tr('Nenhum consumo registrado.')}</td></tr>
                  )}
                  {consumos.map(c => (
                    <tr key={c.id} className={c.cancelado ? styles.rvCancelado : ''}>
                      <td>
                        <span className={styles.rvCelTit}>{c.item?.descricao ?? '—'}</span>
                        <span className={styles.rvCelSub}>{fmtBRL(c.valor)} {tr('cada')}{c.cancelado ? tr(' · cancelado') : ''}</span>
                      </td>
                      <td>{pad2(c.quantidade)}</td>
                      <td>{(c.data_hora_registro ?? '').slice(0, 16)}</td>
                      <td className={[styles.rvDir, styles.rvForte].join(' ')}>{fmtBRL(totalConsumo(c))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </RvSecao>

          {h.observacao && (
            <RvSecao icon={FileText} titulo={tr('Observação')}>
              <p className={styles.rvTexto}>{h.observacao}</p>
            </RvSecao>
          )}

          {h.motivo_cancelamento?.motivo_cancelamento && (
            <RvSecao icon={XCircle} titulo={tr('Motivo do cancelamento')}>
              <p className={styles.rvTexto}>
                {h.motivo_cancelamento.motivo_cancelamento}
                {h.motivo_cancelamento.funcionario?.nome && ` — ${h.motivo_cancelamento.funcionario.nome}`}
                {h.motivo_cancelamento.data_hora_registro && `, ${h.motivo_cancelamento.data_hora_registro}`}
              </p>
            </RvSecao>
          )}
        </div>

        {/* Resumo financeiro */}
        <aside className={styles.rvResumo}>
          <h4 className={styles.rvResumoTit}>{tr('Resumo financeiro')}</h4>
          <div className={styles.rvLinha}><span>{tr('Hospedagem')}</span><b>{fmtBRL(h.valor_total)}</b></div>
          <div className={styles.rvLinha}><span>{tr('Consumo')}</span><b>{fmtBRL(contas.consumo)}</b></div>
          <hr className={styles.rvSep} />
          <div className={[styles.rvLinha, styles.rvLinhaTotal].join(' ')}><span>{tr('Total da')} {tipoHosp(h.status).toLowerCase()}</span><b>{fmtBRL(contas.total)}</b></div>
          {quitado ? (
            <p className={styles.rvQuitado}><img src={icoOk} alt="" /> {tr('Pago integralmente')}</p>
          ) : (<>
            <div className={[styles.rvLinha, styles.rvLinhaPend].join(' ')}>
              <span>{tr('Saldo pendente')}</span><b>{fmtBRL(contas.pendente)}</b>
            </div>
            <p className={styles.rvSituacao}><Clock size={14} /> {contas.pago > 0 ? tr('Pagamento parcial') : tr('Aguardando pagamento')}</p>
          </>)}
          <div className={styles.rvPgBloco}>
            <div className={styles.rvPgHead}>
              <h5>{tr('Pagamentos')}</h5>
              {recebidos > 0 && <span className={styles.rvRecebidos}><Check size={13} /> {recebidos} {tr('recebido')}{recebidos !== 1 ? 's' : ''}</span>}
            </div>
            {pagamentos.length === 0 ? <p className={styles.rvVazio}>{tr('Nenhum pagamento registrado.')}</p> : (
              <ul className={styles.rvPagamentos}>
                {pagamentos.map(p => {
                  const valido = pagamentoValido(p);
                  return (
                    <li key={p.uuid ?? p.id} className={p.cancelado ? styles.rvCancelado : ''}>
                      <span className={[styles.rvPgIcon, valido ? '' : styles.rvPgIconOff].join(' ')}>
                        {iconePagamento(p.tipo_pagamento?.descricao)}
                      </span>
                      <div className={styles.rvPgTxt}>
                        <p className={styles.rvPgTit}>
                          <b>{p.tipo_pagamento?.descricao ?? '—'}</b>
                          {p.data_hora_registro && <span>{dataExtenso(p.data_hora_registro)} · {soHora(p.data_hora_registro)}</span>}
                        </p>
                        <p className={styles.rvPgSub}>{p.nome_pagador || '—'}</p>
                      </div>
                      <div className={styles.rvPgValor}>
                        <p className={styles.rvForte}>{fmtBRL(p.valor)}</p>
                        {!valido && <p className={styles.rvPgSub}>{p.cancelado ? tr('Cancelado') : tr('Pendente')}</p>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

      <footer className={styles.rvFoot}>
        <ShieldCheck size={16} className={styles.rvInfoIcon} />
        <div>
          <p className={styles.rvFootTxt}>
            {tr('Registrada em')} {dataExtenso(h.data_hora_registro) || '—'}{soHora(h.data_hora_registro) && tr(', às {{v0}}', { v0: soHora(h.data_hora_registro) })}
          </p>
          {h.funcionario?.nome && <p className={styles.rvPgSub}>{tr('por')} {h.funcionario.nome}</p>}
        </div>
        <div className={styles.rvAcoes} data-noprint>
          <button type="button" className={styles.rvBtnResumo} onClick={baixarResumo}>
            <Download size={15} /> {tr('Baixar resumo')}
          </button>
          <button type="button" className={styles.rvBtnResumo} onClick={imprimir}>
            <Printer size={15} /> {tr('Imprimir')}
          </button>
        </div>
      </footer>
    </div>
  );
}

// ── Campo de data só com máscara (dd/mm/aaaa), sem calendário ──
function DateMaskInput({ value, onChange, className = '' }) {
  const [text, setText] = useState(() => fmtDateBR(value));

  // Sincroniza quando o valor vem de fora (troca de pessoa, carregar cadastro…)
  useEffect(() => {
    const fromValue = fmtDateBR(value);
    if (value ? fromValue !== text : parseDateBR(text)) setText(fromValue);
  }, [value]); // eslint-disable-line

  const handle = e => {
    const masked = maskDate(e.target.value);
    setText(masked);
    onChange(parseDateBR(masked));
  };

  const invalida = text.length === 10 && !parseDateBR(text);

  return (
    <>
      <Input
        value={text}
        onChange={handle}
        placeholder={tr('dd/mm/aaaa')}
        inputMode="numeric"
        maxLength={10}
        className={className}
      />
      {invalida && <span className={styles.cpfMsg} style={{ color:'#ef4444' }}>{tr('Data inválida')}</span>}
    </>
  );
}

// ── Formulário de pessoa ──────────────────────────────────────
/**
 * `mostrarVeiculos` desliga a seção de veículos. No cadastro novo ela só
 * aparece quando a caixa "Possui veículo" está marcada; na edição segue
 * sempre visível. `opcoes` (as caixas "Possui veículo"…) entra antes dos
 * veículos, para que eles abram abaixo da caixa que os ligou.
 */
function PessoaForm({ data, onChange, onFetchCEP, onCheckCPF, showErrors = false, titular = null, mostrarVeiculos = true, opcoes = null }) {
  const [pedir, balao] = useDecisao();
  const [cepLoading, setCepLoading] = useState(false);
  const [cpfStatus,  setCpfStatus]  = useState(null);
  const [useTitularTel,  setUseTitularTel]  = useState(false);
  const [useTitularEmail, setUseTitularEmail] = useState(false);
  const [useTitularEnd,  setUseTitularEnd]  = useState(false);

  const set      = (field, val) => onChange(prev => ({ ...prev, [field]: val }));
  const hasErr   = field => showErrors && !data[field];

  const handleCPF = async v => {
    const masked = maskCPF(v);
    set('cpf', masked);
    const raw = unmask(masked);
    if (raw.length < 11) { setCpfStatus(null); return; }
    if (!validarCPF(raw)) { setCpfStatus('invalid'); return; }
    setCpfStatus('loading');
    const exists = await onCheckCPF(raw);
    setCpfStatus(exists ? 'exists' : 'ok');
  };

  const handleCEP = async v => {
    const masked = maskCEP(v);
    set('cep', masked);
    if (unmask(masked).length === 8) {
      setCepLoading(true);
      try { await onFetchCEP(masked, onChange); }
      finally { setCepLoading(false); }
    }
  };

  const toggleTitularTel = (checked) => {
    setUseTitularTel(checked);
    if (checked && titular?.telefone) set('telefone', titular.telefone);
  };
  const toggleTitularEmail = (checked) => {
    setUseTitularEmail(checked);
    if (checked && titular?.email) set('email', titular.email);
  };
  const toggleTitularEnd = (checked) => {
    setUseTitularEnd(checked);
    if (checked && titular) {
      onChange(prev => ({
        ...prev,
        cep: titular.cep ?? prev.cep,
        endereco: titular.endereco ?? prev.endereco,
        bairro: titular.bairro ?? prev.bairro,
        municipio: titular.municipio ?? prev.municipio,
        estado: titular.estado ?? prev.estado,
        pais: titular.pais ?? prev.pais,
        numero: titular.numero ?? prev.numero,
        complemento: titular.complemento ?? prev.complemento,
      }));
    }
  };

  // Veículo entra por um editor: "+ Veículo" abre os campos e só o "Confirmar"
  // joga o veículo na lista. O rascunho fica em data.veiculoEdit — no mesmo
  // objeto da pessoa, para quem salva poder ver que há edição aberta;
  // buildPessoaBody monta o corpo campo a campo, então essa chave não vaza
  // para a API. { index: null } = veículo novo; index n = editando o n-ésimo.
  const veiculosEndRef = useRef(null);
  const setVeicMulti = (i, campos) => onChange(p => ({ ...p, veiculos: (p.veiculos ?? []).map((x, k) => (k === i ? { ...x, ...campos } : x)) }));
  const addVeic = () => {
    onChange(p => ({ ...p, veiculos: [...(p.veiculos ?? []), blankVeiculo()] }));
    setTimeout(() => veiculosEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
  };
  const removeVeiculo = (i, alvo) => {
    const placa = data.veiculos?.[i]?.placa;
    pedir(alvo, {
      mensagem: tr('Tem certeza que deseja remover {{v0}}?', { v0: placa ? tr('o veículo {{placa}}', { placa }) : tr('este veículo') }),
      confirmar: tr('Remover'), perigo: true,
      onConfirm: () => onChange(p => ({
        ...p,
        veiculos: (p.veiculos ?? []).filter((_, k) => k !== i),
        veiculoEdit: p.veiculoEdit?.index === i ? null : p.veiculoEdit,
      })),
    });
  };

  // A caixa "Possui veículo" acabou de ser marcada e não há nenhum na lista:
  // o editor já abre, para a seção não nascer vazia. Só no momento em que a
  // caixa muda — na edição de um hóspede a seção começa fechada.
  const veicAntes = useRef(mostrarVeiculos);
  useEffect(() => {
    if (mostrarVeiculos && !veicAntes.current && (data.veiculos?.length ?? 0) === 0) addVeic();
    veicAntes.current = mostrarVeiculos;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mostrarVeiculos]);

  return (
    <Pilha>
      {balao}
      <Titulo>{tr('Dados pessoais')}</Titulo>
      <Cartao>
        <Grade>
          <Campo span="3" label={tr('Nome completo')} obrigatorio erro={hasErr('nome')}>
            <Input value={data.nome} onChange={e => set('nome', maskNome(e.target.value))} placeholder={tr('Nome completo')} />
          </Campo>
          <Campo label="CPF" obrigatorio erro={hasErr('cpf') && !cpfStatus}
            tom={cpfStatus === 'invalid' ? 'ruim' : cpfStatus === 'exists' ? 'aviso' : cpfStatus === 'ok' ? 'bom' : undefined}
            nota={cpfStatus === 'invalid' ? tr('CPF inválido') : cpfStatus === 'exists' ? tr('CPF já cadastrado') : cpfStatus === 'ok' ? tr('CPF disponível') : cpfStatus === 'loading' ? tr('Carregando...') : null}>
            <Input value={data.cpf} onChange={e => handleCPF(e.target.value)} placeholder="000.000.000-00" />
          </Campo>
          <Campo label={tr('Data de nascimento')} obrigatorio erro={hasErr('dataNascimento')}>
            <DateMaskInput value={data.dataNascimento} onChange={d => set('dataNascimento', d)} />
          </Campo>
          <Campo label={tr('Sexo')}>
            <Select value={data.sexo} onChange={e => set('sexo', e.target.value)}>
              {SEXO_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
          </Campo>
          <Campo label="RG">
            <Input value={data.rg} onChange={e => set('rg', e.target.value)} placeholder="RG" />
          </Campo>
          <Campo label={tr('Telefone')} obrigatorio erro={hasErr('telefone')}>
            <Input value={data.telefone} onChange={e => set('telefone', maskPhone(e.target.value))} placeholder="(00) 00000-0000" disabled={useTitularTel} />
          </Campo>
          <Campo label={tr('E-mail')}>
            <Input type="email" value={data.email} onChange={e => set('email', e.target.value)} placeholder={tr('email@exemplo.com')} disabled={useTitularEmail} />
          </Campo>
        </Grade>
        {titular && <Marcar label={tr('Usar telefone do titular')} checked={useTitularTel} onChange={toggleTitularTel} />}
        {titular && <Marcar label={tr('Usar e-mail do titular')} checked={useTitularEmail} onChange={toggleTitularEmail} />}
      </Cartao>

      <Titulo>{tr('Endereço')}</Titulo>
      <Cartao>
        {titular && <Marcar label={tr('Usar endereço do titular')} checked={useTitularEnd} onChange={toggleTitularEnd} />}
        <Grade>
          <Campo label="CEP" obrigatorio erro={hasErr('cep')} nota={cepLoading ? tr('Carregando...') : null}>
            <Input value={data.cep} onChange={e => handleCEP(e.target.value)} placeholder="00000-000" disabled={useTitularEnd} />
          </Campo>
          <Campo span="2" label={tr('Endereço')}>
            <Input value={data.endereco} onChange={e => set('endereco', e.target.value)} placeholder={tr('Rua / Av.')} />
          </Campo>
          <Campo label={tr('Número')}><Input value={data.numero} onChange={e => set('numero', e.target.value)} placeholder="0" /></Campo>
          <Campo label={tr('Bairro')}><Input value={data.bairro} onChange={e => set('bairro', e.target.value)} /></Campo>
          <Campo label={tr('Município')}><Input value={data.municipio} onChange={e => set('municipio', e.target.value)} /></Campo>
          <Campo label={tr('Estado')}><Input value={data.estado} onChange={e => set('estado', e.target.value)} placeholder="UF" /></Campo>
          <Campo label={tr('País')}><Input value={data.pais} onChange={e => set('pais', e.target.value)} placeholder={tr('Brasil')} /></Campo>
          <Campo label={tr('Complemento')}><Input value={data.complemento} onChange={e => set('complemento', e.target.value)} placeholder={tr('Apto, Bloco...')} /></Campo>
        </Grade>
      </Cartao>

      {opcoes}

      {mostrarVeiculos && (<>
        <Titulo>{tr('Veículos')}</Titulo>
        {(data.veiculos ?? []).map((v, i) => (
          <Cartao key={i}>
            <Grade>
              <Campo label={tr('Tipo')}>
                <Select value={tipoCanon(v.tipo)} onChange={e => setVeicMulti(i, { tipo: e.target.value, marca: '' })}>
                  <option value="">{tr('Selecione')}</option>
                  {TIPOS_VEICULO.map(t => <option key={t} value={t}>{tr(t)}</option>)}
                </Select>
              </Campo>
              <Campo label={tr('Marca')} obrigatorio erro={showErrors && !v.marca}>
                <SearchableCombobox value={v.marca} onChange={val => setVeicMulti(i, { marca: val })}
                  options={MARCAS_POR_TIPO[tipoCanon(v.tipo)] ?? []}
                  placeholder={tipoCanon(v.tipo) ? tr('Selecione a marca') : tr('Selecione o tipo antes')}
                  hasError={showErrors && !v.marca} />
              </Campo>
              <Campo label={tr('Modelo')} obrigatorio erro={showErrors && !v.modelo}>
                <Input value={v.modelo} onChange={e => setVeicMulti(i, { modelo: e.target.value })} placeholder={tr('Ex: Civic')} />
              </Campo>
              <Campo label={tr('Placa')} obrigatorio erro={showErrors && !cleanPlaca(v.placa)}>
                <Input value={v.placa} onChange={e => setVeicMulti(i, { placa: maskPlaca(e.target.value) })} placeholder="AAA0A00" />
              </Campo>
              <Campo label={tr('Cor')}>
                <SearchableCombobox value={v.cor} onChange={val => setVeicMulti(i, { cor: val })} options={CORES_VEICULO} placeholder={tr('Ex: Preto')} />
              </Campo>
              <CelulaAcao>
                <Redondo onClick={(e) => removeVeiculo(i, e)} title={tr('Remover veículo')} aria-label={tr('Remover veículo')} style={{ color: 'var(--danger)' }}><Trash2 size={15} /></Redondo>
              </CelulaAcao>
            </Grade>
          </Cartao>
        ))}
        <div className={styles.acoesFim}><Botao onClick={addVeic}><Plus size={14} /> {tr('Veículo')}</Botao></div>
        <div ref={veiculosEndRef} />
      </>)}
    </Pilha>
  );
}

/**
 * Dependente. Por padrão herda contato e endereço do titular, então só pede
 * nome, CPF e nascimento. Desmarcando "usar os dados do titular" o formulário
 * completo aparece no lugar.
 */
function DependenteForm({ onRemover, data, onChange, titular, index, onFetchCEP, onCheckCPF, showErrors = false }) {
  const usarTitular = data.usarDadosTitular !== false;
  const set     = (field, val) => onChange(prev => ({ ...prev, [field]: val }));
  const hasErr  = field => showErrors && !data[field];
  const cpfRaw  = unmask(data.cpf ?? '');
  const cpfRuim = cpfRaw.length === 11 && !validarCPF(cpfRaw);

  return (
    <Pilha>
      <Titulo>{index != null ? tr('Dependente {{v0}}', { v0: index + 1 }) : tr('Dependente')}</Titulo>
      <Cartao>
        <Marcar label={tr('Usar os dados do titular')} checked={usarTitular} onChange={v => set('usarDadosTitular', v)}
          acao={onRemover && <Redondo onClick={onRemover} title={tr('Remover dependente')} aria-label={tr('Remover dependente')} style={{ color: 'var(--danger)' }}><Trash2 size={15} /></Redondo>} />
        <Grade>
          {usarTitular && (
            <Campo span="2" label={tr('Nome completo')} obrigatorio erro={hasErr('nome')}>
              <Input value={data.nome} onChange={e => set('nome', maskNome(e.target.value))} placeholder={tr('Nome completo')} />
            </Campo>
          )}
          {usarTitular && (
            <Campo label="CPF" obrigatorio erro={hasErr('cpf')} tom="ruim" nota={cpfRuim ? tr('CPF inválido') : null}>
              <Input value={data.cpf} onChange={e => set('cpf', maskCPF(e.target.value))} placeholder="000.000.000-00" />
            </Campo>
          )}
          {usarTitular && (
            <Campo label={tr('Data de nascimento')} obrigatorio erro={hasErr('dataNascimento')}>
              <DateMaskInput value={data.dataNascimento} onChange={d => set('dataNascimento', d)} />
            </Campo>
          )}
          {usarTitular && (
            <Campo label={tr('Sexo')}>
              <Select value={data.sexo} onChange={e => set('sexo', e.target.value)}>
                {SEXO_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
            </Campo>
          )}
          <Campo span={usarTitular ? undefined : '3'} label={tr('Parentesco')}>
            <Select value={data.parentesco ?? ''} onChange={e => set('parentesco', e.target.value)}>
              {PARENTESCO_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
          </Campo>
        </Grade>
      </Cartao>
      {!usarTitular && (
        <PessoaForm data={data} onChange={onChange} onFetchCEP={onFetchCEP} onCheckCPF={onCheckCPF}
          showErrors={showErrors} titular={titular} mostrarVeiculos={false} />
      )}
    </Pilha>
  );
}

// ── Formulário de empresa ─────────────────────────────────────
function EmpresaForm({ data, onChange, onFetchCNPJ, onFetchCEP, editMode = false }) {
  const [cnpjLoading, setCnpjLoading] = useState(false);
  const [cepLoading,  setCepLoading]  = useState(false);
  const [cnpjExists,  setCnpjExists]  = useState(false);

  const set = (field, val) => onChange(prev => ({ ...prev, [field]: val }));

  const handleCNPJ = async v => {
    const masked = maskCNPJ(v);
    set('cnpj', masked);
    setCnpjExists(false);
    const raw = unmask(masked);
    if (raw.length === 14) {
      setCnpjLoading(true);
      try {
        await onFetchCNPJ(masked);
        if (!editMode) {
          // Use termo= for searching registered CNPJs
          const check = await cadastroApi.listarEmpresas({ termo: raw, size: 1 });
          if ((check?.content ?? []).length > 0) setCnpjExists(true);
        }
      } finally { setCnpjLoading(false); }
    }
  };

  const handleCEP = async v => {
    const masked = maskCEP(v);
    set('cep', masked);
    if (unmask(masked).length === 8) {
      setCepLoading(true);
      try { await onFetchCEP(masked, onChange); }
      finally { setCepLoading(false); }
    }
  };

  return (
    <Pilha>
      <Titulo>{tr('Dados empresariais')}</Titulo>
      <Cartao>
        <Grade>
          <Campo label="CNPJ" obrigatorio erro={cnpjExists} tom={cnpjExists ? 'ruim' : undefined} nota={cnpjExists ? tr('CNPJ já cadastrado no sistema!') : cnpjLoading ? tr('Carregando...') : null}>
            <Input value={data.cnpj} onChange={e => handleCNPJ(e.target.value)} placeholder="00.000.000/0000-00" />
          </Campo>
          <Campo span="2" label={tr('Razão social')} obrigatorio><Input value={data.razaoSocial} onChange={e => set('razaoSocial', e.target.value)} /></Campo>
          <Campo label={tr('Nome fantasia')}><Input value={data.nomeFantasia} onChange={e => set('nomeFantasia', e.target.value)} /></Campo>
          <Campo label={tr('Telefone')}><Input value={data.telefone} onChange={e => set('telefone', maskPhone(e.target.value))} placeholder="(00) 00000-0000" /></Campo>
          <Campo label={tr('E-mail')}><Input type="email" value={data.email} onChange={e => set('email', e.target.value)} placeholder={tr('contato@empresa.com')} /></Campo>
        </Grade>
      </Cartao>

      <Titulo>{tr('Endereço')}</Titulo>
      <Cartao>
        <Grade>
          <Campo label="CEP" nota={cepLoading ? tr('Carregando...') : null}><Input value={data.cep} onChange={e => handleCEP(e.target.value)} placeholder="00000-000" /></Campo>
          <Campo span="2" label={tr('Endereço')}><Input value={data.endereco} onChange={e => set('endereco', e.target.value)} placeholder={tr('Rua / Av.')} /></Campo>
          <Campo label={tr('Número')}><Input value={data.numero} onChange={e => set('numero', e.target.value)} placeholder="0" /></Campo>
          <Campo label={tr('Bairro')}><Input value={data.bairro} onChange={e => set('bairro', e.target.value)} /></Campo>
          <Campo label={tr('Município')}><Input value={data.municipio} onChange={e => set('municipio', e.target.value)} /></Campo>
          <Campo label={tr('Estado')}><Input value={data.estado} onChange={e => set('estado', e.target.value)} /></Campo>
          <Campo label={tr('País')}><Input value={data.pais} onChange={e => set('pais', e.target.value)} /></Campo>
          <Campo label={tr('Complemento')}><Input value={data.complemento} onChange={e => set('complemento', e.target.value)} placeholder={tr('Sala, Bloco...')} /></Campo>
        </Grade>
      </Cartao>
    </Pilha>
  );
}

// ─────────────────────────────────────────────────────────────
export default function RegistersPage() {
  const { can } = usePermissions();
  const canCadastrar  = can('CADASTRO', 'CADASTRO');
  const canAtualizar  = can('CADASTRO', 'ATUALIZAR');
  const canBloquear   = can('CADASTRO', 'BLOQUEIO');
  const canHistorico  = can('CADASTRO', 'ACESSO HISTORICO');

  const [items,          setItems]          = useState([]);
  const [loading,        setLoading]        = useState(false);
  const [notification,   setNotification]   = useState(null);
  const [isSubmitting,   setIsSubmitting]   = useState(false);
  const [page,           setPage]           = useState(0);
  const [totalPages,     setTotalPages]     = useState(0);
  const [totalElements,  setTotalElements]  = useState(0);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState('todos');
  const [ordenacao,  setOrdenacao]  = useState('DATA_CADASTRO');
  const [direcao,    setDirecao]    = useState('DESC');
  const sortRef = useRef({ ordenacao: 'DATA_CADASTRO', direcao: 'DESC' });
  const searchDebounce = useRef(null);

  // modais
  // CPF/CNPJ do que acabou de ser cadastrado — a lista anima essas linhas
  // quando elas chegam no recarregamento. Limpa sozinho depois da animação.
  const [recemCriados, setRecemCriados] = useState(() => new Set());
  const destacarNovos = (docs) => {
    const limpos = docs.map((d) => unmask(d ?? '')).filter(Boolean);
    if (!limpos.length) return;
    setRecemCriados(new Set(limpos));
    setTimeout(() => setRecemCriados(new Set()), 2600);
  };

  // caixas do fim do cadastro de hóspede
  const [temVeiculo,     setTemVeiculo]     = useState(false);
  const [temDependentes, setTemDependentes] = useState(false);
  const [temEmpresa,     setTemEmpresa]     = useState(false);

  // Dependente entra por um editor, como o veículo: "+ Dependente" abre o
  // formulário e só o "Confirmar" joga a pessoa na lista.
  // { index: null } = dependente novo; index n = editando o n-ésimo.

  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = e => setIsDesktop(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const [showAddPessoa,  setShowAddPessoa]  = useState(false);
  const [showAddEmpresa, setShowAddEmpresa] = useState(false);
  const [showEdit,       setShowEdit]       = useState(false);
  const [detailItem,     setDetailItem]     = useState(null);
  const [detailType,     setDetailType]     = useState('pessoa');

  // painel geral, exibido enquanto nenhum cadastro está selecionado
  const [stats,        setStats]        = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  // aba aberta na ficha do hóspede: dados | dependentes | empresa | veiculos | historico
  const [abaFicha, setAbaFicha] = useState('dados');
  const [editMode,       setEditMode]       = useState(false);

  // forms
  const [titular,     setTitular]     = useState(blankPessoa());
  const [dependentes, setDependentes] = useState([]);
  const [editPessoa,  setEditPessoa]  = useState(blankPessoa());
  const [empresa,     setEmpresa]     = useState(blankEmpresa());

  // validação + prévia no cadastro de hóspede
  const [showErrors,  setShowErrors]  = useState(false);
  const [confirmStep, setConfirmStep] = useState(false);

  // link empresa no cadastro de hóspede
  const [linkSearch,  setLinkSearch]  = useState('');
  const [linkResults, setLinkResults] = useState([]);
  const [linkLoading, setLinkLoading] = useState(false);
  const [linkEmpresa, setLinkEmpresa] = useState(null);
  const linkDebounce = useRef(null);

  // novo hóspede — índice ativo no sidebar (-1 = titular, 0..n = dependentes)

  // vinculados (detalhe empresa)
  const [vinculSearch,  setVinculSearch]  = useState('');
  const [vinculResults, setVinculResults] = useState([]);
  const [vinculLoading, setVinculLoading] = useState(false);
  const vinculDebounce = useRef(null);

  // dependentes search (detalhe pessoa)
  const [depSearch,        setDepSearch]        = useState('');
  const [depSearchResults, setDepSearchResults] = useState([]);
  const [depSearchLoading, setDepSearchLoading] = useState(false);
  const depSearchDebounce = useRef(null);

  // empresa search (detalhe pessoa — aba empresa)
  const [empSearch,        setEmpSearch]        = useState('');
  const [empSearchResults, setEmpSearchResults] = useState([]);
  const [empSearchLoading, setEmpSearchLoading] = useState(false);
  const empSearchDebounce = useRef(null);

  const [pedir, balaoDecisao] = useDecisao();

  const showNotif = (msg, type = 'success') => {
    setNotification({ message: msg, type });
    setTimeout(() => setNotification(null), 3200);
  };

  const fetchCEP = async (cep, setter) => {
    const raw = unmask(cep);
    if (raw.length !== 8) return;
    let d;
    try { d = await cadastroApi.buscarCEP(raw); }
    catch { showNotif(tr('CEP não encontrado.'), 'error'); return; }
    if (!d) { showNotif(tr('CEP não encontrado.'), 'error'); return; }
    // O back-end pode devolver estado/municipio/pais como string ("MARANHÃO")
    // ou como objeto ({ descricao: "MARANHÃO" }). Normaliza os dois formatos.
    const desc = v => (v && typeof v === 'object' ? v.descricao : v) || '';
    setter(prev => ({
      ...prev,
      endereco:    d.endereco    || prev.endereco,
      bairro:      d.bairro      || prev.bairro,
      complemento: d.complemento || prev.complemento,
      pais:        desc(d.pais)      || prev.pais,
      estado:      desc(d.estado)    || prev.estado,
      municipio:   desc(d.municipio) || prev.municipio,
    }));
    if (d.endereco || desc(d.municipio)) showNotif(tr('CEP encontrado!'));
    else showNotif(tr('CEP não encontrado.'), 'error');
  };

  const fetchCNPJ = async (cnpj) => {
    const raw = unmask(cnpj);
    if (raw.length !== 14) return;
    const d = await cadastroApi.buscarCNPJ(raw);
    setEmpresa(prev => ({
      ...prev,
      razaoSocial:  d.razaoSocial  || prev.razaoSocial,
      nomeFantasia: d.nomeFantasia || prev.nomeFantasia,
      telefone:     d.telefone     || prev.telefone,
      email:        d.email        || prev.email,
      cep:          d.endereco?.cep ? maskCEP(d.endereco.cep) : prev.cep,
      endereco:     d.endereco?.endereco     || prev.endereco,
      bairro:       d.endereco?.bairro       || prev.bairro,
      complemento:  d.endereco?.complemento  || prev.complemento,
      pais:         d.endereco?.pais?.descricao      || prev.pais,
      estado:       d.endereco?.estado?.descricao    || prev.estado,
      municipio:    d.endereco?.municipio?.descricao || prev.municipio,
    }));
  };

  const checkCPF = async raw => {
    try {
      const res = await cadastroApi.listarPessoas({ termo: raw, size: 1 });
      return (res?.content ?? []).length > 0;
    } catch { return false; }
  };

  const fetchData = useCallback(async (term = '', mode = 'todos', pg = 0) => {
    setLoading(true);
    try {
      const sp   = buildSearchParams(term);
      const base = { size: 15, page: pg };
      const { ordenacao: ord, direcao: dir } = sortRef.current;

      let res;
      if (mode === 'empresas' || sp.cnpj) {
        const params = { ...base };
        // o back só tem `termo`; com só dígitos ele compara pelo CNPJ
        const termo = sp.cnpj ?? sp.termo;
        if (termo) params.termo = termo;
        res = await cadastroApi.listarEmpresas(params);
        setItems((res?.content ?? []).map(e => ({ ...e, _type: 'empresa' })));
      } else {
        const params = { ...base, ...sp, ordenacao: ord, direcao: dir };
        if (mode === 'bloqueados') params.status = 'BLOQUEADO';
        if (mode === 'hospedados') params.status = 'HOSPEDADO';
        res = await cadastroApi.listarPessoas(params);
        setItems((res?.content ?? []).map(p => ({ ...p, _type: 'pessoa' })));
      }
      setTotalPages(res?.totalPages ?? 0);
      setTotalElements(res?.totalElements ?? 0);
    } catch {
      showNotif(tr('Erro ao carregar cadastros.'), 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData('', 'todos', 0); }, [fetchData]);

  // Totais do painel geral. Cada contagem é um `size: 1` — só o totalElements
  // interessa, então o corpo vem vazio.
  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const [pessoas, hospedados, bloqueados, empresas] = await Promise.all([
        cadastroApi.listarPessoas({ size: 1 }),
        cadastroApi.listarPessoas({ size: 1, status: 'HOSPEDADO' }),
        cadastroApi.listarPessoas({ size: 1, status: 'BLOQUEADO' }),
        cadastroApi.listarEmpresas({ size: 1 }),
      ]);
      setStats({
        pessoas:    pessoas?.totalElements    ?? 0,
        hospedados: hospedados?.totalElements ?? 0,
        bloqueados: bloqueados?.totalElements ?? 0,
        empresas:   empresas?.totalElements   ?? 0,
      });
    } catch {
      setStats(null);
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => { fetchStats(); }, [fetchStats]);

  useEffect(() => {
    clearTimeout(searchDebounce.current);
    if (searchTerm.length >= 3) {
      searchDebounce.current = setTimeout(() => {
        setPage(0); fetchData(searchTerm, filterMode, 0);
      }, 400);
    } else if (searchTerm.length === 0) {
      fetchData('', filterMode, 0);
    }
    return () => clearTimeout(searchDebounce.current);
  }, [searchTerm]); // eslint-disable-line

  useEffect(() => {
    clearTimeout(linkDebounce.current);
    if (linkSearch.length >= 3) {
      linkDebounce.current = setTimeout(async () => {
        setLinkLoading(true);
        try {
          const res = await cadastroApi.listarEmpresas({ termo: linkSearch, size: 8 });
          setLinkResults(res?.content ?? []);
        } catch (e) {
          setLinkResults([]);
          showNotif(e.message || tr('Erro ao buscar empresa.'), 'error');
        } finally { setLinkLoading(false); }
      }, 400);
    } else { setLinkResults([]); }
    return () => clearTimeout(linkDebounce.current);
  }, [linkSearch]);

  // Auto-search vinculados
  useEffect(() => {
    clearTimeout(vinculDebounce.current);
    if (vinculSearch.length >= 2) {
      vinculDebounce.current = setTimeout(async () => {
        setVinculLoading(true);
        try {
          const res = await cadastroApi.listarPessoas({ termo: vinculSearch, size: 20 });
          setVinculResults(res?.content ?? []);
        } catch {} finally { setVinculLoading(false); }
      }, 300);
    } else { setVinculResults([]); }
    return () => clearTimeout(vinculDebounce.current);
  }, [vinculSearch]);

  // Auto-search dependentes
  useEffect(() => {
    clearTimeout(depSearchDebounce.current);
    if (depSearch.length >= 2) {
      depSearchDebounce.current = setTimeout(async () => {
        setDepSearchLoading(true);
        try {
          const res = await cadastroApi.listarPessoas({ termo: depSearch, size: 20 });
          setDepSearchResults(res?.content ?? []);
        } catch {} finally { setDepSearchLoading(false); }
      }, 300);
    } else { setDepSearchResults([]); }
    return () => clearTimeout(depSearchDebounce.current);
  }, [depSearch]);

  // Auto-search empresas (aba empresa do detalhe de pessoa)
  useEffect(() => {
    clearTimeout(empSearchDebounce.current);
    if (empSearch.length >= 2) {
      empSearchDebounce.current = setTimeout(async () => {
        setEmpSearchLoading(true);
        try {
          const res = await cadastroApi.listarEmpresas({ termo: empSearch, size: 20 });
          setEmpSearchResults(res?.content ?? []);
        } catch {} finally { setEmpSearchLoading(false); }
      }, 300);
    } else { setEmpSearchResults([]); }
    return () => clearTimeout(empSearchDebounce.current);
  }, [empSearch]);

  const refreshDetailPessoa = async () => {
    const res = await cadastroApi.listarPessoas({ id: detailItem.id, size: 1 });
    const updated = res?.content?.[0] ?? res;
    if (updated) setDetailItem({ ...updated, _type: 'pessoa' });
    fetchData(searchTerm, filterMode, page);
  };

  const handleVincularDependente = (pessoaId, nome, alvo) => pedir(alvo, {
    mensagem: tr('Vincular {{v0}} como dependente de {{v1}}?', { v0: nome || tr('esta pessoa'), v1: detailItem.nome || tr('este hóspede') }),
    confirmar: tr('Vincular'),
    onConfirm: () => vincularDependente(pessoaId),
  });
  const vincularDependente = async (pessoaId) => {
    try {
      await cadastroApi.vincularTitular({ titular: { id: detailItem.id }, acompanhante: { id: pessoaId }, vinculo: true });
      showNotif(tr('Dependente vinculado!'));
      setDepSearch(''); setDepSearchResults([]);
      await refreshDetailPessoa();
    } catch (e) { showNotif(e.message || tr('Erro ao vincular.'), 'error'); }
  };

  const handleDesvincularDependente = (pessoaId, alvo) => pedir(alvo, {
    mensagem: tr('Tem certeza que deseja desvincular este dependente?'),
    confirmar: tr('Desvincular'), perigo: true,
    onConfirm: () => desvincularDependente(pessoaId),
  });
  const desvincularDependente = async pessoaId => {
    try {
      await cadastroApi.vincularTitular({ titular: { id: detailItem.id }, acompanhante: { id: pessoaId }, vinculo: false });
      showNotif(tr('Dependente desvinculado!'));
      await refreshDetailPessoa();
    } catch (e) { showNotif(e.message || tr('Erro ao desvincular.'), 'error'); }
  };

  const handleVincularEmpresa = (empresaId, nome, alvo) => pedir(alvo, {
    mensagem: tr('Vincular {{v0}} à empresa {{v1}}?', { v0: detailItem.nome || tr('este hóspede'), v1: nome || tr('selecionada') }),
    confirmar: tr('Vincular'),
    onConfirm: () => vincularEmpresa(empresaId),
  });
  const vincularEmpresa = async (empresaId) => {
    try {
      await cadastroApi.vincularPessoa({ empresa: { id: empresaId }, pessoa: { id: detailItem.id }, ativo: true });
      showNotif(tr('Empresa vinculada!'));
      setEmpSearch(''); setEmpSearchResults([]);
      await refreshDetailPessoa();
    } catch (e) { showNotif(e.message || tr('Erro ao vincular empresa.'), 'error'); }
  };

  const handleDesvincularEmpresa = (empresaId, alvo) => pedir(alvo, {
    mensagem: tr('Tem certeza que deseja desvincular esta empresa?'),
    confirmar: tr('Desvincular'), perigo: true,
    onConfirm: () => desvincularEmpresa(empresaId),
  });
  const desvincularEmpresa = async empresaId => {
    try {
      await cadastroApi.vincularPessoa({ empresa: { id: empresaId }, pessoa: { id: detailItem.id }, ativo: false });
      showNotif(tr('Empresa desvinculada!'));
      await refreshDetailPessoa();
    } catch (e) { showNotif(e.message || tr('Erro ao desvincular empresa.'), 'error'); }
  };

  const changeFilter = mode => {
    // Trocar entre Hóspedes e Empresas muda o tipo listado: o detalhe aberto
    // deixaria de corresponder à lista, então é fechado.
    const eraEmpresas = filterMode === 'empresas';
    if (eraEmpresas !== (mode === 'empresas')) setDetailItem(null);
    setFilterMode(mode); setPage(0); fetchData(searchTerm, mode, 0);
  };
  const goToPage     = pg   => { setPage(pg); fetchData(searchTerm, filterMode, pg); };
  const changeSort   = (ord, dir) => {
    sortRef.current = { ordenacao: ord, direcao: dir };
    setOrdenacao(ord); setDirecao(dir);
    setPage(0); fetchData(searchTerm, filterMode, 0);
  };

  const handleRemoveDependente = (i, alvo) => {
    const nome = dependentes[i]?.nome;
    pedir(alvo, {
      mensagem: tr('Tem certeza que deseja remover {{v0}}?', { v0: nome ? tr('o dependente {{nome}}', { nome }) : tr('este dependente') }),
      confirmar: tr('Remover'), perigo: true,
      onConfirm: () => {
        setDependentes(prev => prev.filter((_, j) => j !== i));
      },
    });
  };

  const handlePreviewPessoa = () => {
    // Um editor aberto guarda dados que ainda não entraram na lista; avançar
    // agora perderia o que foi digitado.
    if (titular.veiculoEdit) {
      showNotif(tr('Confirme ou cancele o veículo em edição.'), 'error');
      return;
    }
    if (!titular.nome || !titular.cpf || !titular.dataNascimento || !titular.telefone || !titular.cep) {
     
      setShowErrors(true);
      showNotif(tr('Preencha os campos obrigatórios do titular (*).'), 'error');
      return;
    }
    if ((titular.veiculos ?? []).some(v => !cleanPlaca(v.placa))) {
     
      showNotif(tr('Preencha a placa de todos os veículos do titular.'), 'error');
      return;
    }
    for (let i = 0; i < dependentes.length; i++) {
      const dep = dependentes[i];
      if (!dep.nome || !dep.cpf || !dep.dataNascimento) {
        setShowErrors(true);
        showNotif(tr('Preencha os campos obrigatórios do dependente {{v0}} (*).', { v0: i + 1 }), 'error');
        return;
      }
      const cpfDep = unmask(dep.cpf ?? '');
      if (cpfDep.length !== 11 || !validarCPF(cpfDep)) {
        setShowErrors(true);
        showNotif(tr('CPF do dependente inválido.'), 'error');
        return;
      }
      // quem não herda do titular precisa dos próprios contato e endereço
      if (dep.usarDadosTitular === false && (!dep.telefone || !dep.cep)) {
        setShowErrors(true);
        showNotif(tr('Preencha telefone e CEP do dependente {{v0}} (*).', { v0: i + 1 }), 'error');
        return;
      }
      if ((dep.veiculos ?? []).some(v => !cleanPlaca(v.placa))) {

        showNotif(tr('Preencha a placa dos veículos do dependente {{v0}}.', { v0: i + 1 }), 'error');
        return;
      }
    }
    // CPF duplicado entre titular e dependentes
    const todos = [titular, ...dependentes];
    const cpfs = todos.map(p => unmask(p.cpf)).filter(Boolean);
    const duplicado = cpfs.find((c, idx) => cpfs.indexOf(c) !== idx);
    if (duplicado) {
      const idxs = todos.reduce((acc, p, i) => (unmask(p.cpf) === duplicado ? [...acc, i] : acc), []);
      const nomes = idxs.map(i => i === 0 ? tr('Titular') : tr('Dependente {{i}}', { i })).join(' e ');
      showNotif(tr('CPF duplicado entre {{nomes}}.', { nomes }), 'error');

      return;
    }
    setShowErrors(false);
    setConfirmStep(true);
  };

  const doSavePessoa = async () => {
    setIsSubmitting(true);
    // guardado antes de limpar o formulário, para a lista saber quem destacar
    const cpfsCriados = [titular.cpf, ...dependentes.map((d) => d.cpf)];
    try {
      await cadastroApi.criarPessoa({
        pessoas: [
          buildPessoaBody(titular, { titular: null }),
          ...dependentes.map(d => buildPessoaBody(comDadosDoTitular(d, titular), { titular: null })),
        ],
        empresas: linkEmpresa ? [{ id: linkEmpresa.id }] : [],
      });
      showNotif(tr('Hóspede(s) cadastrado(s) com sucesso!'));
      setShowAddPessoa(false);
      setConfirmStep(false); setShowErrors(false);
      setTitular(blankPessoa()); setDependentes([]);
      setLinkEmpresa(null); setLinkSearch(''); setLinkResults([]);
      destacarNovos(cpfsCriados);
      fetchData(searchTerm, filterMode, page);
    } catch (e) { showNotif(e.message || tr('Erro ao cadastrar.'), 'error'); }
    finally { setIsSubmitting(false); }
  };

  const handleSaveEmpresa = async () => {
    if (!empresa.razaoSocial || !empresa.cnpj) {
      showNotif(tr('Preencha CNPJ e Razão Social.'), 'error'); return;
    }
    setIsSubmitting(true);
    try {
      const cnpjRaw = unmask(empresa.cnpj);
      const body = {
        cnpj:          cnpjRaw,
        razao_social:  up(empresa.razaoSocial),
        nome_fantasia: up(empresa.nomeFantasia),
        tipo_empresa:  empresa.tipoEmpresa || 'CLIENTE',
        telefone:      unmask(empresa.telefone),
        email:         (empresa.email ?? '').trim() || null,
        cep:           unmask(empresa.cep),
        endereco:      up(empresa.endereco),
        bairro:        up(empresa.bairro),
        complemento:   up(empresa.complemento),
        numero:        up(empresa.numero),
        pais:          up(empresa.pais) || 'BRASIL',
        estado:        up(empresa.estado),
        municipio:     up(empresa.municipio),
      };
      if (editMode && detailItem?.id) {
        await cadastroApi.atualizarEmpresa({ id: detailItem.id, ...body });
        showNotif(tr('Empresa atualizada!'));
      } else {
        // Use termo= endpoint for checking duplicates
        const check = await cadastroApi.listarEmpresas({ termo: cnpjRaw, size: 1 });
        if ((check?.content ?? []).length > 0) {
          showNotif(tr('CNPJ já cadastrado!'), 'error');
          setIsSubmitting(false); return;
        }
        await cadastroApi.criarEmpresa(body);
        showNotif(tr('Empresa cadastrada com sucesso!'));
        destacarNovos([cnpjRaw]);
      }
      setShowAddEmpresa(false); setEmpresa(blankEmpresa()); setEditMode(false);
      fetchData(searchTerm, filterMode, page);
    } catch (e) { showNotif(e.message || tr('Erro ao salvar empresa.'), 'error'); }
    finally { setIsSubmitting(false); }
  };

  const openEditPessoa = p => {
    if (p.status === 'BLOQUEADO') return;
    // data_nascimento vem da API em dd/mm/yyyy; converte para Date
    const rawNasc = p.data_nascimento ?? p.dataNascimento;
    let dataNasc = null;
    if (rawNasc) {
      if (/^\d{2}\/\d{2}\/\d{4}$/.test(rawNasc)) {
        const [dd, mm, yyyy] = rawNasc.split('/');
        dataNasc = new Date(`${yyyy}-${mm}-${dd}T12:00:00`);
      } else {
        dataNasc = new Date(rawNasc + 'T12:00:00');
      }
    }
    setEditPessoa({
      nome:               p.nome ?? '',
      dataNascimento:     dataNasc,
      cpf:                maskCPF(p.cpf ?? ''),
      rg:                 p.rg ?? '',
      email:              p.email ?? '',
      profissao:          p.profissao ?? '',
      telefone:           maskPhone(p.telefone ?? ''),
      sexo:               String(p.sexo ?? ''),
      pais:               p.pais ?? 'Brasil',
      estado:             p.estado ?? '',
      municipio:          p.municipio ?? '',
      endereco:           p.endereco ?? '',
      complemento:        p.complemento ?? '',
      cep:                maskCEP(p.cep ?? ''),
      bairro:             p.bairro ?? '',
      numero:             p.numero ?? '',
      status:             p.status ?? 'ATIVO',
      titularId:          p.titularId ?? null,
      empresasVinculadas: p.empresas_vinculadas ?? p.empresasVinculadas ?? [],
      veiculos:           (p.veiculos_vinculados ?? p.veiculos ?? []).map(v => ({
        ...(v.id ? { id: v.id } : {}),
        tipo: tipoCanon(v.tipo),
        modelo: v.modelo ?? '', marca: v.marca ?? '',
        ano: String(v.ano ?? ''), placa: v.placa ?? '', cor: v.cor ?? '',
      })),
    });
    setShowEdit(true);
  };

  const handleSaveEditPessoa = async () => {
    if (editPessoa.veiculoEdit) {
      showNotif(tr('Confirme ou cancele o veículo em edição.'), 'error');
      return;
    }
    if ((editPessoa.veiculos ?? []).some(v => !cleanPlaca(v.placa))) {
      showNotif(tr('Preencha a placa de todos os veículos.'), 'error');
      return;
    }
    setIsSubmitting(true);
    try {
      await cadastroApi.atualizarPessoa({ id: detailItem.id, ...buildPessoaBody(editPessoa) });
      showNotif(tr('Pessoa atualizada!'));
      setShowEdit(false);
      await refreshDetailPessoa();
    } catch (e) { showNotif(e.message || tr('Erro ao editar.'), 'error'); }
    finally { setIsSubmitting(false); }
  };

  const handleToggleStatus = (alvo) => {
    if (detailItem.status === 'BLOQUEADO') { alternarStatus(); return; }
    pedir(alvo, {
      mensagem: tr('Tem certeza que deseja bloquear o cadastro de {{v0}}?', { v0: detailItem.nome || 'este hóspede' }),
      confirmar: tr('Bloquear'), perigo: true,
      onConfirm: alternarStatus,
    });
  };
  const alternarStatus = async () => {
    const novoStatus = detailItem.status === 'BLOQUEADO' ? 'ATIVO' : 'BLOQUEADO';
    setIsSubmitting(true);
    try {
      await cadastroApi.atualizarPessoa({ id: detailItem.id, ...buildPessoaBody(detailItem, { status: novoStatus }) });
      showNotif(tr('Status alterado para {{novoStatus}}!', { novoStatus }));
      setDetailItem(prev => ({ ...prev, status: novoStatus }));
      fetchData(searchTerm, filterMode, page);
    } catch (e) { showNotif(e.message || tr('Erro ao alterar status.'), 'error'); }
    finally { setIsSubmitting(false); }
  };

  const openDetail = (item, alvo) => {
    // um cadastro aberto na direita sai da frente; se já tinha algo digitado, pergunta antes
    if (formAtivo) {
      const pessoaDigitada = [titular.nome, titular.cpf, titular.telefone, titular.email, titular.rg,
        titular.cep, titular.endereco, titular.dataNascimento].some(Boolean)
        || (titular.veiculos?.length ?? 0) > 0 || dependentes.length > 0;
      const empresaDigitada = !editMode && [empresa.cnpj, empresa.razaoSocial, empresa.nomeFantasia].some(Boolean);
      const sujo = formAtivo === 'pessoa-nova' ? pessoaDigitada
        : formAtivo === 'empresa' ? empresaDigitada
        : true;
      const msg = formAtivo === 'pessoa-edit' || (formAtivo === 'empresa' && editMode)
        ? tr('Deseja descartar as alterações em andamento?')
        : tr('Deseja descartar o cadastro em andamento?');
      if (sujo) {
        pedir(alvo, { mensagem: msg, confirmar: tr('Descartar'), perigo: true, onConfirm: () => { descartarForm(); abrirDetalhe(item); } });
        return;
      }
      descartarForm();
    }
    abrirDetalhe(item);
  };
  const descartarForm = () => {
      setShowAddPessoa(false); setShowErrors(false); setConfirmStep(false);
      setTitular(blankPessoa()); setDependentes([]);
      setLinkEmpresa(null); setLinkSearch(''); setLinkResults([]);
      setTemVeiculo(false); setTemDependentes(false); setTemEmpresa(false);
      setShowEdit(false);
      setShowAddEmpresa(false); setEditMode(false); setEmpresa(blankEmpresa());
  };
  const abrirDetalhe = (item) => {
    setDetailItem(item);
    setDetailType(item._type === 'empresa' ? 'empresa' : 'pessoa');
    setAbaFicha('dados');
    // limpa as buscas de vínculo do registro anterior
    setVinculSearch(''); setVinculResults([]);
    setEmpSearch('');    setEmpSearchResults([]);
    setDepSearch('');    setDepSearchResults([]);
  };

  const closeDetail = () => setDetailItem(null);

  const handleVincular = async pessoaId => {
    try {
      const vinculadoIds = (detailItem?.pessoas_vinculadas ?? detailItem?.pessoasVinculadas ?? []).map(p => p.id);
      if (vinculadoIds.includes(pessoaId)) {
        showNotif(tr('Esta pessoa já está vinculada!'), 'error');
        return;
      }
      await cadastroApi.vincularPessoa({ empresa: { id: detailItem.id }, pessoa: { id: pessoaId }, ativo: true });
      showNotif(tr('Pessoa vinculada!'));
      const res = await cadastroApi.buscarEmpresaPorId(detailItem.id);
      const updated = res?.content?.[0] ?? res;
      setDetailItem({ ...updated, _type: 'empresa' });
      setVinculSearch('');
      setVinculResults([]);
    } catch (e) { showNotif(e.message || tr('Erro ao vincular.'), 'error'); }
  };

  const handleDesvincular = (pessoaId, alvo) => pedir(alvo, {
    mensagem: tr('Tem certeza que deseja desvincular esta pessoa?'),
    confirmar: tr('Desvincular'), perigo: true,
    onConfirm: () => desvincular(pessoaId),
  });
  const desvincular = async pessoaId => {
    try {
      await cadastroApi.vincularPessoa({ empresa: { id: detailItem.id }, pessoa: { id: pessoaId }, ativo: false });
      showNotif(tr('Pessoa desvinculada!'));
      const res = await cadastroApi.buscarEmpresaPorId(detailItem.id);
      const updated = res?.content?.[0] ?? res;
      setDetailItem({ ...updated, _type: 'empresa' });
    } catch (e) { showNotif(e.message || tr('Erro ao desvincular.'), 'error'); }
  };

  const openEditEmpresa = () => {
    if (detailItem?.status === 'BLOQUEADO') return;
    const e = detailItem;
    setEmpresa({
      cnpj: maskCNPJ(e.cnpj ?? ''),
      razaoSocial: e.razaoSocial ?? e.razao_social ?? '',
      nomeFantasia: e.nomeFantasia ?? e.nome_fantasia ?? '',
      telefone: e.telefone ?? '',
      email: e.email ?? '',
      cep: maskCEP(e.cep ?? ''),
      endereco: e.endereco ?? '', bairro: e.bairro ?? '',
      complemento: e.complemento ?? '', numero: e.numero ?? '',
      pais: e.pais ?? 'Brasil', estado: e.estado ?? '', municipio: e.municipio ?? '',
      tipoEmpresa: e.tipoEmpresa ?? e.tipo_empresa ?? 'CLIENTE',
    });
    setEditMode(true); setShowAddEmpresa(true);
  };

  // Status da lista, no botão de filtro ao lado da busca.
  // "Empresas" não entra aqui: virou o alternador do topo.
  const statusFilters = [
    { id: 'todos',      label: tr('Todos')      },
    { id: 'hospedados', label: tr('Hospedados') },
    { id: 'bloqueados', label: tr('Bloqueados') },
  ];
  const isEmpresasTab = filterMode === 'empresas';
  // quantidade de cada status, mostrada entre parênteses no menu do filtro
  const qtdFiltro = { todos: stats?.pessoas ?? 0, hospedados: stats?.hospedados ?? 0, bloqueados: stats?.bloqueados ?? 0 };

  const vinculadosList   = detailItem?.pessoas_vinculadas ?? detailItem?.pessoasVinculadas ?? [];
  const veiculosList     = detailItem?.veiculos_vinculados ?? detailItem?.veiculos ?? [];
  const empresasList     = detailItem?.empresas_vinculadas ?? detailItem?.empresasVinculadas ?? [];
  const dependentesList  = detailItem?.acompanhantes ?? [];

  const nomeListing = item =>
    item._type === 'empresa'
      ? (item.razaoSocial || item.razao_social || item.nomeFantasia || '—')
      : (item.nome || '—');

  const empresaLabel = e => {
    const razao    = e?.razaoSocial ?? e?.razao_social;
    const fantasia = e?.nomeFantasia ?? e?.nome_fantasia;
    if (razao && fantasia && razao !== fantasia) return `${razao} (${fantasia})`;
    return razao || fantasia || '—';
  };

  const isBloqueado = detailItem?.status === 'BLOQUEADO';

  // Data de cadastro no formato "18 Abr 2021" usado no subtítulo do detalhe.
  const cadastradoEm = fmtDataExtensa(detailItem?.data_hora_registro) || '—';
  const horaRegistro = horaDe(detailItem?.data_hora_registro);

  // ── Campos que o back-end ainda não devolve. // MOCK ──
  // Derivados do id (valores estáveis, mas fictícios). Ver registersMocks.js.
  const categoria = mockCategoria(detailItem?.id);

  // Qual formulário ocupa o painel. Os estados são os mesmos de quando eram
  // modais — só a renderização mudou de lugar.
  const formMode = showAddPessoa ? 'pessoa-nova'
    : showEdit ? 'pessoa-edit'
    : showAddEmpresa ? 'empresa'
    : null;

  // Teste: no desktop, sem ficha aberta, o cadastro da aba atual já fica aberto
  // na coluna da direita. ROLLBACK: trocar `formAtivo` por `formMode` no render.
  const formAtivo = formMode
    ?? (!detailItem && isDesktop ? (isEmpresasTab ? 'empresa' : 'pessoa-nova') : null);

  // As três caixas do fim do cadastro. Marcar abre a seção correspondente;
  // desmarcar descarta o que estava preenchido, para não salvar escondido.
  // Marcar não cria item nenhum: quem abre o editor é o próprio PessoaForm
  // (veículo) ou o abrirDependente daqui. Desmarcar joga a lista fora.
  const toggleTemVeiculo = (on) => {
    setTemVeiculo(on);
    if (!on) setTitular(prev => ({ ...prev, veiculos: [], veiculoEdit: null }));
  };

  const toggleTemDependentes = (on) => {
    setTemDependentes(on);
    if (on) { if (dependentes.length === 0) setDependentes([blankPessoa()]); }
    else { setDependentes([]); }
  };

  const toggleTemEmpresa = (on) => {
    setTemEmpresa(on);
    if (!on) { setLinkEmpresa(null); setLinkSearch(''); setLinkResults([]); }
  };

  const cancelAddPessoa = (alvo) => {
    const temDados = titular.nome || titular.cpf || dependentes.length > 0;
    if (temDados) {
      pedir(alvo, { mensagem: tr('Deseja descartar o cadastro em andamento?'), confirmar: tr('Descartar'), perigo: true, onConfirm: encerrarCadastro });
      return;
    }
    encerrarCadastro();
  };
  const encerrarCadastro = () => {
    setShowAddPessoa(false); setShowErrors(false);
    setConfirmStep(false);
    setTitular(blankPessoa()); setDependentes([]);
    setLinkEmpresa(null); setLinkSearch(''); setLinkResults([]);
    setTemVeiculo(false); setTemDependentes(false); setTemEmpresa(false);
  };

  // Corpo do cadastro de hóspede: a etapa de confirmação ou o formulário.
  const addPessoaBody = (
    confirmStep ? (
      <Pilha>
        <ConfirmPessoa pessoa={titular} empresa={linkEmpresa} empresaNome={empresaLabel(linkEmpresa)} />
        {dependentes.map((d, i) => (
          <ConfirmPessoa key={i} pessoa={d} dependente usaTitular={d.usarDadosTitular !== false} />
        ))}
      </Pilha>
    ) : (
      <Pilha>
        <PessoaForm
          key="reg-titular"
          data={titular} onChange={setTitular}
          onFetchCEP={fetchCEP} onCheckCPF={checkCPF}
          showErrors={showErrors}
          mostrarVeiculos={temVeiculo}
          opcoes={
            <Cartao>
              <Par colunas={3}>
              <Marcar label={tr('Possui veículo')} checked={temVeiculo} onChange={toggleTemVeiculo} />
              <Marcar label={tr('Possui acompanhantes')} checked={temDependentes} onChange={toggleTemDependentes} />
              <Marcar label={tr('Vínculo com empresa registrada')} checked={temEmpresa} onChange={toggleTemEmpresa} />
            </Par>
            </Cartao>
          }
        />

        {temDependentes && (<>
          {dependentes.map((dep, i) => (
            <Pilha key={i}>
              <DependenteForm
                index={i}
                onRemover={(e) => handleRemoveDependente(i, e)}
                data={dep}
                onChange={(fn) => setDependentes(prev => prev.map((x, k) => (k === i ? (typeof fn === 'function' ? fn(x) : fn) : x)))}
                titular={titular}
                onFetchCEP={fetchCEP}
                onCheckCPF={checkCPF}
                showErrors={showErrors}
              />
            </Pilha>
          ))}
          <div className={styles.acoesFim}><Botao onClick={() => setDependentes(prev => [...prev, blankPessoa()])}><Plus size={14} /> {tr('Dependente')}</Botao></div>
        </>)}

        {temEmpresa && (<>
          <Titulo>{tr('Empresa')}</Titulo>
          {linkEmpresa ? (
            <Cartao>
              <Registro titulo={empresaLabel(linkEmpresa)} valor={maskCNPJ(linkEmpresa.cnpj ?? '')}
                acao={<Redondo onClick={() => setLinkEmpresa(null)} title={tr('Desvincular empresa')} aria-label={tr('Desvincular empresa')}><Trash2 size={15} /></Redondo>} />
            </Cartao>
          ) : (<>
            <Busca value={linkSearch} onChange={setLinkSearch} carregando={linkLoading} placeholder={tr('Buscar por nome ou CNPJ (mín. 3 caracteres)...')} />
            {linkResults.length > 0 && (
              <Cartao>
                {linkResults.map(e => (
                  <Item key={e.id} inicio={<Building2 size={18} />} titulo={empresaLabel(e)} sub={maskCNPJ(e.cnpj ?? '')}
                    onClick={() => { setLinkEmpresa(e); setLinkSearch(''); setLinkResults([]); }} />
                ))}
              </Cartao>
            )}
          </>)}
        </>)}
      </Pilha>
    )
  );

  const fecharEmpresa = () => { setShowAddEmpresa(false); setEditMode(false); setEmpresa(blankEmpresa()); };
  const abrirCadastro = () => {
    if (!detailItem && !editMode && !showEdit && (isEmpresasTab ? formAtivo === 'empresa' : formAtivo === 'pessoa-nova')) return;
    if (isEmpresasTab) { setEmpresa(blankEmpresa()); setEditMode(false); setShowAddEmpresa(true); return; }
    setTitular(blankPessoa()); setDependentes([]);
    setLinkEmpresa(null); setLinkSearch(''); setLinkResults([]);
    setShowErrors(false);
    setTemVeiculo(false); setTemDependentes(false); setTemEmpresa(false);
    setShowAddPessoa(true);
  };
  const statusTag = (status, feminino) => (
    status === 'BLOQUEADO' ? <Etiqueta tom="vermelho">{feminino ? tr('Bloqueada') : tr('Bloqueado')}</Etiqueta>
      : status === 'HOSPEDADO' ? <Etiqueta>{tr('Hospedado')}</Etiqueta> : null
  );
  const contatos = (d) => (<>
    {d.telefone && <Redondo href={`https://wa.me/55${unmask(d.telefone)}`} target="_blank" rel="noopener noreferrer" title="WhatsApp" aria-label="WhatsApp"><img src={iconWhatsapp} alt="" width={18} height={18} /></Redondo>}
    {d.email && <Redondo href={`mailto:${d.email}`} title={tr('Enviar e-mail')} aria-label={tr('Enviar e-mail')}><img src={iconGmail} alt="" width={18} height={18} /></Redondo>}
  </>);
  const endereco = (d) => [[d.endereco, d.numero].filter(Boolean).join(', '), d.bairro].filter(Boolean).join(' — ');
  const cidade = (d) => [d.municipio, d.estado].filter(Boolean).join(' — ');
  const voltarDetalhe = isDesktop ? undefined : closeDetail;
  const fecharDetalhe = isDesktop ? closeDetail : undefined;

  const painelDetalhe = () => {
    if (formAtivo === 'pessoa-nova') return (
      <Painel>
        <Topo titulo={confirmStep ? tr('Revisar dados') : tr('Novo hóspede')}
          onVoltar={formMode && !isDesktop ? (e) => cancelAddPessoa(e) : undefined}
          onFechar={formMode && isDesktop ? (e) => cancelAddPessoa(e) : undefined} />
        <Miolo>{addPessoaBody}</Miolo>
        <Rodape>
          {confirmStep ? (<>
            <Botao onClick={() => setConfirmStep(false)}>{tr('Voltar')}</Botao>
            <Botao variante="primario" carregando={isSubmitting} onClick={doSavePessoa}>{tr('Confirmar e salvar')}</Botao>
          </>) : (<>
            <Botao onClick={() => setTitular(blankPessoa())}>{tr('Limpar')}</Botao>
            <Botao variante="primario" onClick={handlePreviewPessoa}>{tr('Próximo')}</Botao>
          </>)}
        </Rodape>
      </Painel>
    );
    if (formAtivo === 'pessoa-edit') return (
      <Painel>
        <Topo titulo={tr('Editar hóspede')} onFechar={() => setShowEdit(false)} />
        <Miolo><PessoaForm data={editPessoa} onChange={setEditPessoa} onFetchCEP={fetchCEP} onCheckCPF={checkCPF} /></Miolo>
        <Rodape>
          <Botao onClick={() => setEditPessoa(blankPessoa())}>{tr('Limpar')}</Botao>
          <Botao variante="primario" carregando={isSubmitting} onClick={handleSaveEditPessoa}>{tr('Salvar')}</Botao>
        </Rodape>
      </Painel>
    );
    if (formAtivo === 'empresa') return (
      <Painel>
        <Topo titulo={editMode ? tr('Editar empresa') : tr('Nova empresa')} onFechar={formMode ? fecharEmpresa : undefined} />
        <Miolo><EmpresaForm data={empresa} onChange={setEmpresa} onFetchCNPJ={fetchCNPJ} onFetchCEP={fetchCEP} editMode={editMode} /></Miolo>
        <Rodape>
          <Botao onClick={() => setEmpresa(blankEmpresa())}>{tr('Limpar')}</Botao>
          <Botao variante="primario" carregando={isSubmitting} onClick={handleSaveEmpresa}>{tr('Salvar')}</Botao>
        </Rodape>
      </Painel>
    );
    if (!detailItem) return null;
    const d = detailItem;

    if (detailType === 'pessoa') {
      const abas = [
        ['dados', tr('Dados')],
        ...(d.titularId == null ? [['dependentes', tr('Dependentes')]] : []),
        ['empresa', tr('Empresa')],
        ['veiculos', tr('Veículos')],
        ...(canHistorico ? [['historico', tr('Histórico')]] : []),
      ];
      return (
        <Painel>
          <Topo onVoltar={voltarDetalhe} onFechar={fecharDetalhe}>
            <Abas itens={abas} aba={abaFicha} onAba={setAbaFicha} rotulo={tr('Seções do cadastro')} />
          </Topo>
          <Miolo>
            <Pessoa nome={d.nome ?? '—'}
              detalhes={[
                d.titularNome ? `${tr('Dep. de')} ${d.titularNome}` : null,
                `${d.funcionario?.nome ? tr('Registrado por {{nome}}', { nome: d.funcionario.nome }) : tr('Autocadastro feito')}${horaRegistro ? tr(' às {{horaRegistro}}', { horaRegistro }) : ''}`,
              ]}>
              {contatos(d)}
            </Pessoa>

            {abaFicha === 'dependentes' && d.titularId == null ? (<>
              <Busca value={depSearch} onChange={setDepSearch} carregando={depSearchLoading} placeholder={tr('Buscar pessoa para vincular como dependente...')} />
              {depSearchResults.length > 0 && (
                <Cartao>
                  {depSearchResults.map(p => {
                    const ja = dependentesList.some(a => a.id === p.id) || p.id === d.id;
                    return (
                      <Item key={p.id} disabled={ja} titulo={p.nome} sub={maskCPF(p.cpf ?? '')}
                        fim={<Etiqueta tom={ja ? 'cinza' : 'azul'}>{ja ? tr('Já vinculado') : tr('Vincular')}</Etiqueta>}
                        onClick={(e) => handleVincularDependente(p.id, p.nome, e)} />
                    );
                  })}
                </Cartao>
              )}
              {dependentesList.length === 0 ? <Vazio>{tr('Sem dependentes vinculados.')}</Vazio> : (
                <Cartao>
                  {dependentesList.map(dep => (
                    <Item key={dep.id} titulo={dep.nome}
                      sub={[maskCPF(dep.cpf ?? ''), dep.status].filter(Boolean).join(' · ')}
                      onClick={(e) => openDetail({ ...dep, _type: 'pessoa' }, e)}
                      acao={<Redondo onClick={(e) => handleDesvincularDependente(dep.id, e)} title={tr('Desvincular')} aria-label={tr('Desvincular dependente')}><Trash2 size={15} /></Redondo>} />
                  ))}
                </Cartao>
              )}
            </>) : abaFicha === 'historico' && canHistorico ? (
              <HistoricoCard tipo="pessoa" id={d.id} embutido />
            ) : abaFicha === 'empresa' ? (<>
              <Busca value={empSearch} onChange={setEmpSearch} carregando={empSearchLoading} placeholder={tr('Buscar empresa para vincular...')} />
              {empSearchResults.length > 0 && (
                <Cartao>
                  {empSearchResults.map(emp => {
                    const ja = empresasList.some(ev => ev.id === emp.id);
                    return (
                      <Item key={emp.id} disabled={ja} inicio={<Building2 size={18} />} titulo={empresaLabel(emp)} sub={maskCNPJ(emp.cnpj ?? '')}
                        fim={<Etiqueta tom={ja ? 'cinza' : 'azul'}>{ja ? tr('Já vinculada') : tr('Vincular')}</Etiqueta>}
                        onClick={(e) => handleVincularEmpresa(emp.id, empresaLabel(emp), e)} />
                    );
                  })}
                </Cartao>
              )}
              {empresasList.length === 0 ? <Vazio>{tr('Sem empresas vinculadas.')}</Vazio> : (
                <Cartao>
                  {empresasList.map(e => (
                    <Item key={e.id} inicio={<Building2 size={18} />} titulo={e.razaoSocial ?? e.razao_social ?? '—'}
                      sub={[maskCNPJ(e.cnpj ?? ''), e.email || mockVinculoEmpresa(d.id, e.id).contatoFinanceiro].filter(Boolean).join(' · ')}
                      acao={<Redondo onClick={(ev) => handleDesvincularEmpresa(e.id, ev)} title={tr('Desvincular')} aria-label={tr('Desvincular empresa')}><Trash2 size={15} /></Redondo>} />
                  ))}
                </Cartao>
              )}
            </>) : abaFicha === 'veiculos' ? (
              veiculosList.length === 0 ? <Vazio>{tr('Sem veículos cadastrados.')}</Vazio> : (
                <Cartao>
                  {veiculosList.map((v, i) => (
                    <Item key={v.id ?? i} inicio={<img className={styles.vTipoImg} src={imgTipo(v.tipo, v.codigo_cor ?? codigoCor(v.cor))} alt={tipoCanon(v.tipo) || tr('Veículo')} />}
                      titulo={[v.marca, v.modelo].filter(Boolean).join(' ') || '—'}
                      sub={[tr(tipoCanon(v.tipo)) || null, v.cor || null, Number(v.ano) ? tr('Ano {{ano}}', { ano: v.ano }) : null].filter(Boolean).join(' · ') || '—'}
                      fim={<PlacaMercosul placa={v.placa} />} />
                  ))}
                </Cartao>
              )
            ) : (<>
              <Cartao>
                <Par colunas={3}>
                  <Linha label={tr('Status')}><Etiqueta tom={isBloqueado ? 'vermelho' : d.status === 'HOSPEDADO' ? 'azul' : 'verde'}>{isBloqueado ? tr('Bloqueado') : d.status === 'HOSPEDADO' ? tr('Hospedado') : tr('Ativo')}</Etiqueta></Linha>
                  <Linha label={tr('Categoria')}>{categoria.nome}</Linha>
                  <Linha label="CPF">{maskCPF(d.cpf ?? '')}</Linha>
                  <Linha label="RG">{d.rg}</Linha>
                  <Linha label={tr('Data de nascimento')}>{d.data_nascimento ?? dateFromApi(d.dataNascimento)}</Linha>
                  <Linha label={tr('Sexo')}>{sexoLabel(d.sexo)}</Linha>
                  <Linha label={tr('Nacionalidade')}>{nacionalidade(d.pais)}</Linha>
                  <Linha label={tr('Profissão')}>{d.profissao}</Linha>
                  <Linha label={tr('Cliente desde')}>{cadastradoEm}</Linha>
                </Par>
              </Cartao>
              <Lado>
                <div>
                  <Titulo>{tr('Contato')}</Titulo>
                  <Cartao>
                    <Linha label={tr('Telefone')}>{d.telefone ? maskPhone(d.telefone) : ''}</Linha>
                    <Linha label={tr('E-mail')}>{d.email}</Linha>
                  </Cartao>
                </div>
                <div>
                  <Titulo>{tr('Endereço')}</Titulo>
                  <Cartao>
                    <Linha label={tr('Endereço')}>{endereco(d)}</Linha>
                    <Linha label={tr('Cidade / CEP')}>{[cidade(d), d.cep ? maskCEP(d.cep) : ''].filter(Boolean).join(' · ')}</Linha>
                  </Cartao>
                </div>
              </Lado>
            </>)}
          </Miolo>
          {(canAtualizar || canBloquear) && (
            <Rodape>
              <Opcoes itens={[canBloquear && {
                label: isBloqueado ? tr('Desbloquear cadastro') : tr('Bloquear cadastro'), perigo: !isBloqueado,
                icon: isBloqueado ? <ShieldCheck size={16} /> : <XCircle size={16} />, disabled: isSubmitting, onClick: handleToggleStatus,
              }]} />
              {canAtualizar && <Botao variante="primario" disabled={isBloqueado} onClick={() => openEditPessoa(d)}>{tr('Editar')}</Botao>}
            </Rodape>
          )}
        </Painel>
      );
    }

    return (
      <Painel>
        <Topo onVoltar={voltarDetalhe} onFechar={fecharDetalhe}>
          <Abas aba={abaFicha} onAba={setAbaFicha} rotulo={tr('Seções do cadastro')}
            itens={[['dados', tr('Dados')], ['pessoas', tr('Pessoas vinculadas')], ...(canHistorico ? [['historico', tr('Histórico')]] : [])]} />
        </Topo>
        <Miolo>
          <Pessoa nome={d.razaoSocial ?? d.razao_social ?? '—'}
            detalhes={[
              `${tr('Cadastrada em')} ${cadastradoEm}${tr(' · {{length}} vinculado{{v1}}', { length: vinculadosList.length, v1: vinculadosList.length !== 1 ? 's' : '' })}`,
              `${tr('Registrado por:')} ${d.funcionario?.nome || '—'}`,
            ]}>
            {contatos(d)}
          </Pessoa>

          {abaFicha === 'pessoas' ? (<>
            <Busca value={vinculSearch} onChange={setVinculSearch} carregando={vinculLoading} placeholder={tr('Buscar pessoa por nome ou CPF...')} />
            {vinculResults.length > 0 && (
              <Cartao>
                {vinculResults.map(p => {
                  const ja = vinculadosList.some(v => v.id === p.id);
                  return (
                    <Item key={p.id} disabled={ja} titulo={p.nome} sub={maskCPF(p.cpf ?? '')}
                      fim={<Etiqueta tom={ja ? 'cinza' : 'azul'}>{ja ? tr('Já vinculado') : tr('Vincular')}</Etiqueta>}
                      onClick={() => { handleVincular(p.id); setVinculSearch(''); setVinculResults([]); }} />
                  );
                })}
              </Cartao>
            )}
            {vinculadosList.length === 0 ? <Vazio>{tr('Nenhum vinculado.')}</Vazio> : (
              <Cartao>
                {vinculadosList.map(p => (
                  <Item key={p.id} titulo={p.nome} sub={maskCPF(p.cpf ?? '')}
                    onClick={(e) => openDetail({ ...p, _type: 'pessoa' }, e)}
                    acao={<Redondo onClick={(e) => handleDesvincular(p.id, e)} title={tr('Desvincular')} aria-label={tr('Desvincular')}><Trash2 size={15} /></Redondo>} />
                ))}
              </Cartao>
            )}
          </>) : abaFicha === 'historico' && canHistorico ? (
            <HistoricoCard tipo="empresa" id={d.id} embutido />
          ) : (<>
            <Cartao>
              <Par>
                <Linha label={tr('Status')}><Etiqueta tom={isBloqueado ? 'vermelho' : 'verde'}>{isBloqueado ? tr('Bloqueada') : tr('Ativa')}</Etiqueta></Linha>
                <Linha label={tr('Tipo')}>{d.tipoEmpresa ?? d.tipo_empresa ?? 'CLIENTE'}</Linha>
              </Par>
              <Linha label="CNPJ">{maskCNPJ(d.cnpj ?? '')}</Linha>
              <Linha label={tr('Nome fantasia')}>{d.nomeFantasia ?? d.nome_fantasia}</Linha>
            </Cartao>
            <Titulo>{tr('Contato')}</Titulo>
            <Cartao>
              <Linha label={tr('Telefone')}>{d.telefone ? maskPhone(d.telefone) : ''}</Linha>
              <Linha label={tr('E-mail')}>{d.email}</Linha>
            </Cartao>
            <Titulo>{tr('Endereço')}</Titulo>
            <Cartao>
              <Linha label={tr('Endereço')}>{endereco(d)}</Linha>
              <Linha label={tr('Cidade / CEP')}>{[cidade(d), d.cep ? maskCEP(d.cep) : ''].filter(Boolean).join(' · ')}</Linha>
            </Cartao>
          </>)}
        </Miolo>
        {canAtualizar && (
          <Rodape><Botao variante="primario" disabled={isBloqueado} onClick={openEditEmpresa}>{tr('Editar')}</Botao></Rodape>
        )}
      </Painel>
    );
  };

  // ─────────────────────────────────────────────────────────
  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <main className={[styles.split, (detailItem || formMode) ? styles.splitListHidden : ''].join(' ')}>
          <div className={styles.listCol}>
            <Painel>
              <Miolo topo>
                <Abas cheia rotulo={tr('Tipo de cadastro')} aba={isEmpresasTab ? 'empresas' : 'hospedes'}
                  itens={[['hospedes', tr('Hóspedes')], ['empresas', tr('Empresas')]]}
                  onAba={(k) => changeFilter(k === 'empresas' ? 'empresas' : 'todos')} />
                <Busca value={searchTerm} onChange={v => setSearchTerm(limparBusca(v, !isEmpresasTab))}
                  carregando={loading && searchTerm.length >= 3}
                  placeholder={isEmpresasTab ? tr('Buscar razão social ou CNPJ...') : tr('Buscar por nome, CPF ou placa...')}
                  fim={!isEmpresasTab && (
                    <MenuFiltro rotulo={tr('Filtrar e ordenar')} icone={<FilterIcon size={16} />}
                      ativo={filterMode !== 'todos' || ordenacao !== 'DATA_CADASTRO' || direcao !== 'DESC'}
                      grupos={[
                        { titulo: tr('Status'), itens: statusFilters.map(({ id, label }) => ({ id, label: stats ? `${label} (${qtdFiltro[id]})` : label, marcado: filterMode === id, onClick: () => changeFilter(id) })) },
                        { titulo: tr('Ordenação'), itens: [
                          ['DATA_CADASTRO', 'DESC', tr('Mais recentes')], ['DATA_CADASTRO', 'ASC', tr('Mais antigos')],
                          ['NOME', 'ASC', tr('Nome A→Z')], ['NOME', 'DESC', tr('Nome Z→A')],
                        ].map(([o, d, label]) => ({ id: o + d, label, marcado: ordenacao === o && direcao === d, onClick: () => changeSort(o, d) })) },
                      ]} />
                  )} />
                {canCadastrar && !formAtivo && <Botao variante="primario" className={styles.btnCadastrar} onClick={abrirCadastro}><Plus size={15} /> {isEmpresasTab ? tr('Cadastrar empresa') : tr('Cadastrar hóspede')}</Botao>}
                {loading ? <SkeletonLista /> : items.length === 0 ? <Vazio>{tr('Nenhum resultado encontrado.')}</Vazio> : (
                  <Cartao>
                    {items.map((item) => {
                      const ativo = detailItem?.id === item.id && detailItem?._type === item._type;
                      const doc = unmask(item.cpf ?? item.cnpj ?? '');
                      const local = [item.municipio, item.estado].filter(Boolean).join('/');
                      return (
                        <Item key={`${item._type}-${item.id}`} className={doc && recemCriados.has(doc) ? styles.listItemNovo : undefined}
                            ativo={ativo}
                            titulo={nomeListing(item)}
                            sub={local && <><MapPin size={12} /> {local}</>}
                            fim={statusTag(item.status, item._type === 'empresa') ?? (isNovo(item) ? <Etiqueta tom="verde">{tr('Novo')}</Etiqueta> : <ChevRight size={16} />)}
                            onClick={(e) => openDetail(item, e)} />
                      );
                    })}
                  </Cartao>
                )}
              </Miolo>
              {totalPages > 1 && (
                <Rodape>
                  {totalPages > 1 && (
                    <div className={styles.paginas}>
                      <Redondo disabled={page === 0} onClick={() => goToPage(page - 1)} aria-label={tr('Página anterior')}><ChevronLeft size={16} /></Redondo>
                      <span>{page + 1} {tr('de')} {totalPages}</span>
                      <Redondo disabled={page >= totalPages - 1} onClick={() => goToPage(page + 1)} aria-label={tr('Próxima página')}><ChevRight size={16} /></Redondo>
                    </div>
                  )}
                </Rodape>
              )}
            </Painel>
          </div>

          <div className={styles.detailCol}>
            {painelDetalhe()}
          </div>
        </main>
      </div>

      {balaoDecisao}
      <Notification notification={notification} />
    </div>
  );
}
