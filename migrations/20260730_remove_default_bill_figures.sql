begin;

delete from bills.water_bills
where bill_name = 'Water'
  and provider = 'Barbados Water Authority'
  and amount = 84.35;

delete from bills.light_bills
where bill_name = 'Electricity'
  and provider = 'Barbados Light & Power'
  and amount = 246.18;

delete from bills.other_bills
where bill_name = 'Mobile'
  and provider = 'Local provider'
  and amount = 79.00;

commit;

