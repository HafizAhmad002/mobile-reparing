// The brand tiles on the home page. `catalog` is the brand's id in data/catalog.js; brands without
// one have no model list yet, so the customer types the model on the booking page.
// Logos: public/images/brands.
const tile = (name, logo, catalog = null) => ({ name, logo: logo && `/images/brands/${logo}.png`, catalog })

export const PHONE_TILES = [
  tile('Apple', 'apple', 'apple'),
  tile('Samsung', 'samsung', 'samsung'),
  tile('Google Pixel', 'google-pixel', 'pixel'),
  tile('Xiaomi', 'xiaomi', 'xiaomi'),
  tile('Redmi', 'redmi', 'redmi'),
  tile('POCO', 'poco', 'poco'),
  tile('Huawei', 'huawei', 'huawei'),
  tile('HONOR', 'honor', 'honor'),
  tile('OnePlus', 'oneplus', 'oneplus'),
  tile('OPPO', 'oppo', 'oppo'),
  tile('vivo', 'vivo', 'vivo'),
  tile('realme', 'realme', 'realme'),
  tile('TECNO', 'tecno', 'tecno'),
  tile('Infinix', 'infinix', 'infinix'),
  tile('itel', 'itel', 'itel'),
  tile('Motorola', 'motorola', 'motorola'),
  tile('Nokia', 'nokia', 'nokia'),
  tile('Sony', 'sony', 'sony'),
  tile('ASUS', 'asus', 'asus'),
  tile('Lenovo', 'lenovo', 'lenovo-phone'),
  tile('TCL', 'tcl', 'tcl-phone'),
  tile('ZTE', 'zte', 'zte-phone'),
  tile('Nothing', 'nothing', 'nothing'),
]

export const TABLET_TILES = [
  tile('Apple iPad', 'apple', 'ipad'),
  tile('Samsung', 'samsung', 'galaxy-tab'),
  tile('Xiaomi', 'xiaomi', 'xiaomi-pad'),
  tile('Lenovo', 'lenovo', 'lenovo'),
  tile('Huawei', 'huawei', 'huawei-pad'),
  tile('HONOR', 'honor', 'honor-pad'),
  tile('realme', 'realme', 'realme-pad'),
  tile('OnePlus', 'oneplus', 'oneplus-pad'),
  tile('Google Pixel', 'google-pixel', 'pixel-tablet'),
  tile('Amazon Fire', null, 'amazon-fire'),
]
