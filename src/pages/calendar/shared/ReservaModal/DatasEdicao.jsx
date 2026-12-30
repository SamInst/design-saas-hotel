import { DatePicker } from '../../../../components/ui/DatePicker';
import { TimePicker } from '../../../../components/ui/TimePicker';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { formatDate, fmtDateBR } from '../../utils/dateUtils';
import { fmtRoom } from '../../utils/formatters';
import { somaMin } from '../../utils/reservaUtils';
import { RoomCombobox } from '../pickers/pickers';

export function datasEdicao(c) {
  const { editActiveTab, inline, renderComparador, linhaCmp, reserva, editQuarto, setEditQuarto,
    editAvailableRooms, categorias, roomDescMap, editAvailLoading, editCheckin, mudaCheckin, pernoite,
    checkinBloqueados, editCheckout, setEditCheckout, maxCheckout, dias, diasNovos, linhasValores, editMeia,
    meiaBloqueada, setEditMeia, setEditHoraMeia, editHoraMeia, editCatCheckout, temMeiaEdit,
    renderDiariasTabela } = c;
  return (
    editActiveTab === 'dados' && !inline && (
      <div className={styles.editDadosRoot}>
        <div className={styles.editDados}>
          <div className={[styles.editDadosForm, styles.gdLinha].join(' ')}>
            {renderComparador([
              linhaCmp(tr('Apartamento'), fmtRoom(reserva.quarto), (
                <div className={styles.editFieldCap}>
                  <RoomCombobox
                    value={editQuarto} onChange={setEditQuarto}
                    availableRooms={editAvailableRooms} categorias={categorias} roomDescMap={roomDescMap} singleSelect
                    loading={editAvailLoading}
                  />
                </div>
              ), editQuarto[0] !== String(reserva.quarto)),
              linhaCmp(tr('Check-in'), fmtDateBR(reserva.dataInicio), (
                <div className={styles.dateCompact}>
                  <DatePicker mode="single" value={editCheckin} sobrio
                    onChange={mudaCheckin} readOnly={!!pernoite}
                    minDate={new Date()}
                    disabledDates={checkinBloqueados}
                    placeholder={tr('Data de check-in')} />
                </div>
              ), (editCheckin ? formatDate(editCheckin) : '') !== reserva.dataInicio),
              linhaCmp(tr('Check-out'), fmtDateBR(reserva.dataFim), (
                <div className={styles.dateCompact}>
                  <DatePicker mode="single" value={editCheckout} sobrio
                    onChange={setEditCheckout}
                    minDate={editCheckin ?? undefined}
                    maxDate={maxCheckout ?? undefined}
                    placeholder={tr('Data de check-out')} />
                </div>
              ), (editCheckout ? formatDate(editCheckout) : '') !== reserva.dataFim),
              linhaCmp(tr('Diárias'), String(dias), String(diasNovos)),
              ...linhasValores(false),
            ])}

            <div className={styles.editDatesGrid}>
              {editCheckout && (
                <div className={styles.meiaDiariaBox}>
                  <label className={styles.empresaModeToggle}>
                    <input type="checkbox" checked={editMeia} disabled={meiaBloqueada && !editMeia}
                      onChange={(e) => {
                        setEditMeia(e.target.checked);
                        if (!e.target.checked) setEditHoraMeia('');
                      }} />
                    <span>{tr('Meia diária')}</span>
                  </label>
                  {editMeia && (
                    <div className={styles.meiaDiariaRow}>
                      <span className={styles.meiaDiariaLabel}>{tr('Hora de saída')}</span>
                      <div className={styles.meiaDiariaInput}>
                        <TimePicker value={editHoraMeia} onChange={setEditHoraMeia} min={somaMin(editCatCheckout, 1)} max={somaMin(editCatCheckout, 720)} />
                      </div>
                      <span className={temMeiaEdit ? styles.meiaDiariaAviso : styles.meiaDiariaHint}>
                        {meiaBloqueada
                          ? tr('O quarto tem entrada na tarde de {{v0}}', { v0: fmtDateBR(formatDate(editCheckout)) })
                          : temMeiaEdit
                            ? tr('Meio valor da diária de {{v0}}', { v0: fmtDateBR(formatDate(editCheckout)) })
                            : tr('Informe uma hora após o checkout da categoria ({{checkoutCatHora}})', { checkoutCatHora: editCatCheckout })}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {renderDiariasTabela()}
      </div>
    )
  );
}
