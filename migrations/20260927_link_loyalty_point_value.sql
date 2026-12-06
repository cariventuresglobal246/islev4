-- Point cash value is the reciprocal of the default points earned per currency unit.
update tourism_entities.loyalty_programmes
set point_value = round(1.0 / points_per_unit, 6)
where points_per_unit > 0;

notify pgrst, 'reload schema';
