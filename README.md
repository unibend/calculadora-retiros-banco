# Calculadora de Retiro · Bs.

Aplicación web progresiva (PWA) ligera diseñada para calcular exactamente cuánto dinero enviar desde una cuenta en Bolívares (`Bs.`) para dejarla con saldo **0** (o lo más cercano posible), tomando en cuenta la comisión de la transferencia.

## Funcionalidad principal

- **Vaciar la cuenta sin errores de cálculo:** Ingresas el saldo total disponible y obtienes el monto exacto que debes transferir para que, al sumarle la comisión, la cuenta quede en **0.00 Bs.**
- **Cálculo de comisión:** Aplica un **0.30%** sobre el monto enviado, con una comisión mínima de **14.00 Bs.** (para saldos de hasta `4,680.66 Bs.`).
- **Desglose inmediato:** Muestra el **Monto a enviar** listo para copiar con un toque y oculta los detalles técnicos (comisión aplicada, total descontado y saldo restante) bajo **Ver más**.
- **100% local y sin conexión:** Todos los cálculos se ejecutan directamente en el navegador y la aplicación se almacena en caché tras la primera visita para funcionar offline e instalarse en el teléfono o computadora.
