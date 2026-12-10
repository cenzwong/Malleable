export interface MortgageInputs {
  propertyPrice: number;
  depositPercent: number;
  annualInterestRate: number;
  termYears: number;
}

export interface AnnualAmortisationRow {
  year: number;
  paid: number;
  principal: number;
  interest: number;
  balance: number;
}

export interface MortgageResult {
  loanPrincipal: number;
  monthlyPayment: number;
  totalInterest: number;
  totalRepayment: number;
  amortisationSchedule: AnnualAmortisationRow[];
}

export function calculateMortgage(inputs: MortgageInputs): MortgageResult {
  const { propertyPrice, depositPercent, annualInterestRate, termYears } = inputs;
  if (!Number.isFinite(propertyPrice) || propertyPrice < 0) throw new Error("Property price must be a finite non-negative number.");
  if (!Number.isFinite(depositPercent) || depositPercent < 0 || depositPercent > 100) throw new Error("Deposit must be between 0 and 100 percent.");
  if (!Number.isFinite(annualInterestRate) || annualInterestRate < 0) throw new Error("Interest rate must be a finite non-negative number.");
  if (!Number.isInteger(termYears) || termYears <= 0 || termYears > 50) throw new Error("Term must be a whole number of years between 1 and 50.");

  const loanPrincipal = propertyPrice * (1 - depositPercent / 100);
  const months = termYears * 12;
  const monthlyRate = annualInterestRate / 100 / 12;
  const monthlyPayment = loanPrincipal === 0
    ? 0
    : monthlyRate === 0
      ? loanPrincipal / months
      : loanPrincipal * monthlyRate / (1 - (1 + monthlyRate) ** -months);
  const totalRepayment = monthlyPayment * months;
  const totalInterest = totalRepayment - loanPrincipal;

  const amortisationSchedule: AnnualAmortisationRow[] = [];
  let balance = loanPrincipal;
  let annualPaid = 0;
  let annualPrincipal = 0;
  let annualInterest = 0;

  for (let month = 1; month <= months; month += 1) {
    const interest = balance * monthlyRate;
    const principal = month === months ? balance : Math.min(balance, monthlyPayment - interest);
    balance = Math.max(0, balance - principal);
    annualPaid += principal + interest;
    annualPrincipal += principal;
    annualInterest += interest;

    if (month % 12 === 0 || month === months) {
      amortisationSchedule.push({
        year: Math.ceil(month / 12),
        paid: annualPaid,
        principal: annualPrincipal,
        interest: annualInterest,
        balance: month === months ? 0 : balance,
      });
      annualPaid = 0;
      annualPrincipal = 0;
      annualInterest = 0;
    }
  }

  return {
    loanPrincipal,
    monthlyPayment,
    totalInterest,
    totalRepayment,
    amortisationSchedule,
  };
}
