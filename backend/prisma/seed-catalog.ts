import {
  AttributeDisplayType,
  HomepageBlockType,
  PrismaClient,
  ProductType,
  StorefrontDisplayMode,
} from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding EcoBlueHer Categories, Simple & Variable Products, and Storefront CMS...');

  // 1. Nested Categories (Parent + Subcategories)
  const categories = [
    {
      id: 'cat-skincare',
      parentId: null,
      name: 'Moroccan Skincare & Beauty',
      slug: 'moroccan-skincare',
      description: 'Cold-pressed Atlas argan oils, botanical serums, and natural Moroccan beauty rituals.',
      featuredImage: '/images/product_argan_elixir_1796159224674.jpg',
      metaTitle: 'Moroccan Skincare & Beauty | EcoBlueHer',
      metaDescription: 'Shop pure Atlas argan oil and organic Moroccan skincare.',
      sortOrder: 1,
      visible: true,
    },
    {
      id: 'cat-argan-oils',
      parentId: 'cat-skincare',
      name: 'Argan & Botanical Oils',
      slug: 'argan-botanical-oils',
      description: '100% organic cold-pressed argan and prickly pear elixirs.',
      featuredImage: '/images/product_argan_elixir_1796159224674.jpg',
      sortOrder: 2,
      visible: true,
    },
    {
      id: 'cat-cosmetics',
      parentId: 'cat-skincare',
      name: 'Natural Cosmetics',
      slug: 'natural-cosmetics',
      description: 'Clean botanical makeup sets and radiant mineral essentials.',
      featuredImage: '/images/product_makeup_set_1796848901321.jpg',
      sortOrder: 3,
      visible: true,
    },
    {
      id: 'cat-home-decor',
      parentId: null,
      name: 'Home & Artisan Decor',
      slug: 'home-artisan-decor',
      description: 'Handcrafted Fes ceramics, pierced brass lanterns, oud candles, and Atlas rugs.',
      featuredImage: '/images/product_zellige_vase_1796159225605.jpg',
      metaTitle: 'Home & Artisan Decor | EcoBlueHer',
      metaDescription: 'Authentic Moroccan home decor handcrafted by master artisans.',
      sortOrder: 4,
      visible: true,
    },
    {
      id: 'cat-lighting-candles',
      parentId: 'cat-home-decor',
      name: 'Lighting & Candles',
      slug: 'lighting-candles',
      description: 'Hand-pierced brass lanterns and royal oud scented candles.',
      featuredImage: '/images/product_brass_lantern_1796159224595.jpg',
      sortOrder: 5,
      visible: true,
    },
    {
      id: 'cat-rugs-ceramics',
      parentId: 'cat-home-decor',
      name: 'Rugs & Ceramics',
      slug: 'rugs-ceramics',
      description: 'Beni Ourain handwoven wool rugs and glazed Zellige vases.',
      featuredImage: '/images/product_atlas_rug_1796159225924.jpg',
      sortOrder: 6,
      visible: true,
    },
    {
      id: 'cat-fashion',
      parentId: null,
      name: 'Fashion & Accessories',
      slug: 'fashion-accessories',
      description: 'Breathable Atlas linen fashion, Marrakech leather bags, activewear, and minimalist watches.',
      featuredImage: '/images/product_woman_fashion_1796848903396.jpg',
      sortOrder: 7,
      visible: true,
    },
    {
      id: 'cat-apparel',
      parentId: 'cat-fashion',
      name: 'Apparel & Activewear',
      slug: 'apparel-activewear',
      description: 'Resort linen dresses and performance athletic kits.',
      featuredImage: '/images/product_sport_kit_1796848902198.jpg',
      sortOrder: 8,
      visible: true,
    },
    {
      id: 'cat-leather-watches',
      parentId: 'cat-fashion',
      name: 'Leather Goods & Watches',
      slug: 'leather-watches',
      description: 'Full-grain leather totes and minimalist Sahara timepieces.',
      featuredImage: '/images/product_leather_tote_1796848899080.jpg',
      sortOrder: 9,
      visible: true,
    },
    {
      id: 'cat-tech',
      parentId: null,
      name: 'Tech & Lifestyle',
      slug: 'tech-lifestyle',
      description: 'Wireless studio audio and curated modern lifestyle gear.',
      featuredImage: '/images/product_wireless_audio_1796848900180.jpg',
      sortOrder: 10,
      visible: true,
    },
  ];

  const catIdMap = new Map<string, string>();
  for (const cat of categories) {
    const resolvedParentId = cat.parentId ? (catIdMap.get(cat.parentId) ?? cat.parentId) : null;
    const saved = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        parentId: resolvedParentId,
        name: cat.name,
        description: cat.description,
        featuredImage: cat.featuredImage,
        metaTitle: cat.metaTitle ?? null,
        metaDescription: cat.metaDescription ?? null,
        sortOrder: cat.sortOrder,
        visible: cat.visible,
      },
      create: {
        ...cat,
        parentId: resolvedParentId,
      },
    });
    catIdMap.set(cat.id, saved.id);
  }

  // 2. Simple Products (5)
  const simpleProducts = [
    {
      id: 'prod-argan-elixir',
      title: 'Pure Atlas Argan Elixir',
      slug: 'pure-atlas-argan-elixir',
      sku: 'EBH-SKN-001',
      shortDescription: '100% organic cold-pressed Moroccan argan oil harvested by women cooperatives in Essaouira.',
      longDescription: '<p>Cold-pressed in small batches from wild Atlas argan kernels. Rich in Vitamin E and essential fatty acids to nourish skin, hair, and nails with a weightless satin finish.</p>',
      regularPrice: 290,
      salePrice: 240,
      wholesalePrice: 175,
      stockQty: 45,
      featuredImage: '/images/product_argan_elixir_1796159224674.jpg',
      galleryImages: ['/images/product_argan_elixir_1796159224674.jpg'],
      tags: ['organic', 'argan', 'bestseller', 'skincare'],
      weightKg: 0.25,
      dimensions: '5 x 5 x 14 cm',
      featured: true,
      categoryIds: ['cat-skincare', 'cat-argan-oils'],
    },
    {
      id: 'prod-oud-candle',
      title: 'Royal Oud Botanical Candle',
      slug: 'royal-oud-botanical-candle',
      sku: 'EBH-DEC-002',
      shortDescription: 'Hand-poured soy & beeswax candle infused with Moroccan oud, cedarwood, and amber.',
      longDescription: '<p>Burn time up to 55 hours. Crafted in Marrakech using pure botanical essential oils and a braided cotton wick for a clean, warm scent throw.</p>',
      regularPrice: 220,
      salePrice: null,
      wholesalePrice: 145,
      stockQty: 38,
      featuredImage: '/images/product_oud_candle_1796159227161.jpg',
      galleryImages: ['/images/product_oud_candle_1796159227161.jpg'],
      tags: ['candle', 'oud', 'home', 'gift'],
      weightKg: 0.45,
      dimensions: '9 x 9 x 11 cm',
      featured: true,
      categoryIds: ['cat-home-decor', 'cat-lighting-candles'],
    },
    {
      id: 'prod-brass-lantern',
      title: 'Hand-Pierced Fes Brass Lantern',
      slug: 'hand-pierced-fes-brass-lantern',
      sku: 'EBH-DEC-003',
      shortDescription: 'Artisanal solid brass lantern hand-chiseled in Fes to cast intricate geometric light.',
      longDescription: '<p>Each lantern takes over 18 hours of hand-piercing by master metalworkers in the Fes medina. Suitable for tabletops, terraces, or pendant installation.</p>',
      regularPrice: 680,
      salePrice: 590,
      wholesalePrice: 440,
      stockQty: 18,
      featuredImage: '/images/product_brass_lantern_1796159224595.jpg',
      galleryImages: ['/images/product_brass_lantern_1796159224595.jpg'],
      tags: ['artisan', 'brass', 'lighting', 'fes'],
      weightKg: 1.4,
      dimensions: '20 x 20 x 38 cm',
      featured: true,
      categoryIds: ['cat-home-decor', 'cat-lighting-candles'],
    },
    {
      id: 'prod-makeup-set',
      title: 'Botanical Glow Makeup Set',
      slug: 'botanical-glow-makeup-set',
      sku: 'EBH-SKN-004',
      shortDescription: 'Curated 4-piece natural mineral makeup collection enriched with argan & rosehip extracts.',
      longDescription: '<p>Includes satin lip tint, luminous cheek balm, botanical primer, and mineral setting powder formulated for all skin tones.</p>',
      regularPrice: 460,
      salePrice: 390,
      wholesalePrice: 290,
      stockQty: 30,
      featuredImage: '/images/product_makeup_set_1796848901321.jpg',
      galleryImages: ['/images/product_makeup_set_1796848901321.jpg'],
      tags: ['makeup', 'beauty', 'set', 'sale'],
      weightKg: 0.35,
      dimensions: '18 x 12 x 6 cm',
      featured: false,
      categoryIds: ['cat-skincare', 'cat-cosmetics'],
    },
    {
      id: 'prod-minimalist-watch',
      title: 'Minimalist Sahara Chrono Watch',
      slug: 'minimalist-sahara-chrono-watch',
      sku: 'EBH-ACC-005',
      shortDescription: 'Ultra-slim brushed steel timepiece with sapphire glass and full-grain leather strap.',
      longDescription: '<p>Japanese quartz movement, 5 ATM water resistance, and interchangeable quick-release Moroccan leather strap.</p>',
      regularPrice: 890,
      salePrice: null,
      wholesalePrice: 620,
      stockQty: 22,
      featuredImage: '/images/product_minimalist_watch_1796848900348.jpg',
      galleryImages: ['/images/product_minimalist_watch_1796848900348.jpg'],
      tags: ['watch', 'minimalist', 'luxury', 'accessories'],
      weightKg: 0.18,
      dimensions: '40 mm case',
      featured: true,
      categoryIds: ['cat-fashion', 'cat-leather-watches'],
    },
  ];

  for (const p of simpleProducts) {
    const { categoryIds, id: _desiredId, ...fields } = p;
    const saved = await prisma.product.upsert({
      where: { slug: p.slug },
      update: {
        title: fields.title,
        shortDescription: fields.shortDescription,
        longDescription: fields.longDescription,
        regularPrice: fields.regularPrice,
        salePrice: fields.salePrice,
        wholesalePrice: fields.wholesalePrice,
        stockQty: fields.stockQty,
        featuredImage: fields.featuredImage,
        galleryImages: fields.galleryImages,
        tags: fields.tags,
        weightKg: fields.weightKg,
        dimensions: fields.dimensions,
        featured: fields.featured,
        productType: ProductType.simple,
        status: 'published',
      },
      create: {
        id: p.id,
        ...fields,
        productType: ProductType.simple,
        status: 'published',
      },
    });
    await prisma.productCategory.deleteMany({ where: { productId: saved.id } });
    await prisma.productCategory.createMany({
      data: categoryIds.map((categoryId) => ({
        productId: saved.id,
        categoryId: catIdMap.get(categoryId) ?? categoryId,
      })),
      skipDuplicates: true,
    });
  }

  // 3. Variable Products (6 — with Color Swatches, Sizes & Wholesale Pricing)
  const variableProducts = [
    {
      id: 'prod-linen-dress',
      title: 'Atlas Linen Resort Dress',
      slug: 'atlas-linen-resort-dress',
      sku: 'EBH-FSH-101',
      shortDescription: 'Breathable stonewashed linen dress tailored for effortless warm-weather elegance.',
      longDescription: '<p>Crafted from 100% breathable flax linen with hand-finished seams, hidden side pockets, and relaxed resort drape.</p>',
      regularPrice: 520,
      salePrice: 460,
      wholesalePrice: 340,
      featuredImage: '/images/product_woman_fashion_1796848903396.jpg',
      galleryImages: ['/images/product_woman_fashion_1796848903396.jpg'],
      tags: ['linen', 'fashion', 'variable', 'bestseller'],
      weightKg: 0.42,
      dimensions: 'Apparel',
      featured: true,
      categoryIds: ['cat-fashion', 'cat-apparel'],
      attributes: [
        {
          id: 'attr-dress-color',
          name: 'Color',
          values: ['Terracotta', 'Atlas Teal', 'Sand'],
          displayType: AttributeDisplayType.color,
          swatches: { Terracotta: '#B85D3B', 'Atlas Teal': '#115E59', Sand: '#D8C5A5' },
        },
        {
          id: 'attr-dress-size',
          name: 'Size',
          values: ['S', 'M', 'L'],
          displayType: AttributeDisplayType.size,
        },
      ],
      variations: [
        { id: 'var-dress-terr-s', sku: 'EBH-FSH-101-TERR-S', attributes: { Color: 'Terracotta', Size: 'S' }, regularPrice: 520, salePrice: 460, wholesalePrice: 340, stockQty: 10 },
        { id: 'var-dress-terr-m', sku: 'EBH-FSH-101-TERR-M', attributes: { Color: 'Terracotta', Size: 'M' }, regularPrice: 520, salePrice: 460, wholesalePrice: 340, stockQty: 14 },
        { id: 'var-dress-terr-l', sku: 'EBH-FSH-101-TERR-L', attributes: { Color: 'Terracotta', Size: 'L' }, regularPrice: 520, salePrice: 460, wholesalePrice: 340, stockQty: 8 },
        { id: 'var-dress-teal-s', sku: 'EBH-FSH-101-TEAL-S', attributes: { Color: 'Atlas Teal', Size: 'S' }, regularPrice: 520, salePrice: 460, wholesalePrice: 340, stockQty: 9 },
        { id: 'var-dress-teal-m', sku: 'EBH-FSH-101-TEAL-M', attributes: { Color: 'Atlas Teal', Size: 'M' }, regularPrice: 520, salePrice: 460, wholesalePrice: 340, stockQty: 12 },
        { id: 'var-dress-teal-l', sku: 'EBH-FSH-101-TEAL-L', attributes: { Color: 'Atlas Teal', Size: 'L' }, regularPrice: 520, salePrice: 460, wholesalePrice: 340, stockQty: 7 },
        { id: 'var-dress-sand-s', sku: 'EBH-FSH-101-SAND-S', attributes: { Color: 'Sand', Size: 'S' }, regularPrice: 520, salePrice: 460, wholesalePrice: 340, stockQty: 6 },
        { id: 'var-dress-sand-m', sku: 'EBH-FSH-101-SAND-M', attributes: { Color: 'Sand', Size: 'M' }, regularPrice: 520, salePrice: 460, wholesalePrice: 340, stockQty: 11 },
        { id: 'var-dress-sand-l', sku: 'EBH-FSH-101-SAND-L', attributes: { Color: 'Sand', Size: 'L' }, regularPrice: 520, salePrice: 460, wholesalePrice: 340, stockQty: 5 },
      ],
    },
    {
      id: 'prod-leather-tote',
      title: 'Handcrafted Marrakech Leather Tote',
      slug: 'handcrafted-marrakech-leather-tote',
      sku: 'EBH-ACC-102',
      shortDescription: 'Vegetable-tanned full-grain leather tote with reinforced handles and laptop sleeve.',
      longDescription: '<p>Hand-stitched in Marrakech using naturally tanned leather that develops a rich patina over years of daily carry.</p>',
      regularPrice: 780,
      salePrice: null,
      wholesalePrice: 540,
      featuredImage: '/images/product_leather_tote_1796848899080.jpg',
      galleryImages: ['/images/product_leather_tote_1796848899080.jpg'],
      tags: ['leather', 'bag', 'marrakech', 'variable'],
      weightKg: 0.95,
      dimensions: '38 x 30 x 14 cm',
      featured: true,
      categoryIds: ['cat-fashion', 'cat-leather-watches'],
      attributes: [
        {
          id: 'attr-tote-color',
          name: 'Color',
          values: ['Cognac', 'Obsidian', 'Camel'],
          displayType: AttributeDisplayType.color,
          swatches: { Cognac: '#8B4513', Obsidian: '#18181B', Camel: '#C19A6B' },
        },
        {
          id: 'attr-tote-size',
          name: 'Size',
          values: ['Standard', 'Large'],
          displayType: AttributeDisplayType.size,
        },
      ],
      variations: [
        { id: 'var-tote-cog-std', sku: 'EBH-ACC-102-COG-STD', attributes: { Color: 'Cognac', Size: 'Standard' }, regularPrice: 780, salePrice: null, wholesalePrice: 540, stockQty: 12 },
        { id: 'var-tote-cog-lrg', sku: 'EBH-ACC-102-COG-LRG', attributes: { Color: 'Cognac', Size: 'Large' }, regularPrice: 890, salePrice: null, wholesalePrice: 610, stockQty: 8 },
        { id: 'var-tote-obs-std', sku: 'EBH-ACC-102-OBS-STD', attributes: { Color: 'Obsidian', Size: 'Standard' }, regularPrice: 780, salePrice: null, wholesalePrice: 540, stockQty: 10 },
        { id: 'var-tote-obs-lrg', sku: 'EBH-ACC-102-OBS-LRG', attributes: { Color: 'Obsidian', Size: 'Large' }, regularPrice: 890, salePrice: null, wholesalePrice: 610, stockQty: 6 },
        { id: 'var-tote-cam-std', sku: 'EBH-ACC-102-CAM-STD', attributes: { Color: 'Camel', Size: 'Standard' }, regularPrice: 780, salePrice: null, wholesalePrice: 540, stockQty: 9 },
        { id: 'var-tote-cam-lrg', sku: 'EBH-ACC-102-CAM-LRG', attributes: { Color: 'Camel', Size: 'Large' }, regularPrice: 890, salePrice: null, wholesalePrice: 610, stockQty: 5 },
      ],
    },
    {
      id: 'prod-atlas-rug',
      title: 'Handwoven Beni Ourain Atlas Rug',
      slug: 'handwoven-beni-ourain-atlas-rug',
      sku: 'EBH-DEC-103',
      shortDescription: 'Plush 100% natural Middle Atlas sheep wool rug knotted by hand in traditional diamond motifs.',
      longDescription: '<p>Each Beni Ourain rug is hand-knotted by Amazigh weavers in the Middle Atlas mountains using undyed highland wool.</p>',
      regularPrice: 1450,
      salePrice: null,
      wholesalePrice: 1050,
      featuredImage: '/images/product_atlas_rug_1796159225924.jpg',
      galleryImages: ['/images/product_atlas_rug_1796159225924.jpg'],
      tags: ['rug', 'wool', 'atlas', 'artisan'],
      weightKg: 6.5,
      dimensions: 'Multiple sizes',
      featured: true,
      categoryIds: ['cat-home-decor', 'cat-rugs-ceramics'],
      attributes: [
        {
          id: 'attr-rug-color',
          name: 'Color',
          values: ['Ivory', 'Charcoal'],
          displayType: AttributeDisplayType.color,
          swatches: { Ivory: '#F5F0E6', Charcoal: '#334155' },
        },
        {
          id: 'attr-rug-size',
          name: 'Size',
          values: ['120x180 cm', '160x230 cm', '200x300 cm'],
          displayType: AttributeDisplayType.size,
        },
      ],
      variations: [
        { id: 'var-rug-ivo-120', sku: 'EBH-DEC-103-IVO-120', attributes: { Color: 'Ivory', Size: '120x180 cm' }, regularPrice: 1450, salePrice: null, wholesalePrice: 1050, stockQty: 6 },
        { id: 'var-rug-ivo-160', sku: 'EBH-DEC-103-IVO-160', attributes: { Color: 'Ivory', Size: '160x230 cm' }, regularPrice: 1890, salePrice: null, wholesalePrice: 1380, stockQty: 5 },
        { id: 'var-rug-ivo-200', sku: 'EBH-DEC-103-IVO-200', attributes: { Color: 'Ivory', Size: '200x300 cm' }, regularPrice: 2450, salePrice: null, wholesalePrice: 1800, stockQty: 3 },
        { id: 'var-rug-cha-120', sku: 'EBH-DEC-103-CHA-120', attributes: { Color: 'Charcoal', Size: '120x180 cm' }, regularPrice: 1450, salePrice: null, wholesalePrice: 1050, stockQty: 4 },
        { id: 'var-rug-cha-160', sku: 'EBH-DEC-103-CHA-160', attributes: { Color: 'Charcoal', Size: '160x230 cm' }, regularPrice: 1890, salePrice: null, wholesalePrice: 1380, stockQty: 4 },
        { id: 'var-rug-cha-200', sku: 'EBH-DEC-103-CHA-200', attributes: { Color: 'Charcoal', Size: '200x300 cm' }, regularPrice: 2450, salePrice: null, wholesalePrice: 1800, stockQty: 2 },
      ],
    },
    {
      id: 'prod-zellige-vase',
      title: 'Fez Zellige Ceramic Vase',
      slug: 'fez-zellige-ceramic-vase',
      sku: 'EBH-DEC-104',
      shortDescription: 'Wheel-thrown Moroccan ceramic vase finished in luminous mineral glaze.',
      longDescription: '<p>Fired twice in traditional kilns in Fes for a waterproof interior and rich artisanal glaze texture.</p>',
      regularPrice: 340,
      salePrice: null,
      wholesalePrice: 230,
      featuredImage: '/images/product_zellige_vase_1796159225605.jpg',
      galleryImages: ['/images/product_zellige_vase_1796159225605.jpg'],
      tags: ['ceramic', 'vase', 'zellige', 'fes'],
      weightKg: 1.2,
      dimensions: '22 cm / 32 cm',
      featured: false,
      categoryIds: ['cat-home-decor', 'cat-rugs-ceramics'],
      attributes: [
        {
          id: 'attr-vase-glaze',
          name: 'Glaze Finish',
          values: ['Cobalt Glaze', 'Atlas Emerald', 'Raw Clay'],
          displayType: AttributeDisplayType.color,
          swatches: { 'Cobalt Glaze': '#1D4ED8', 'Atlas Emerald': '#0F766E', 'Raw Clay': '#B67B5B' },
        },
        {
          id: 'attr-vase-height',
          name: 'Height',
          values: ['22 cm', '32 cm'],
          displayType: AttributeDisplayType.size,
        },
      ],
      variations: [
        { id: 'var-vase-cob-22', sku: 'EBH-DEC-104-COB-22', attributes: { 'Glaze Finish': 'Cobalt Glaze', Height: '22 cm' }, regularPrice: 340, salePrice: null, wholesalePrice: 230, stockQty: 14 },
        { id: 'var-vase-cob-32', sku: 'EBH-DEC-104-COB-32', attributes: { 'Glaze Finish': 'Cobalt Glaze', Height: '32 cm' }, regularPrice: 480, salePrice: null, wholesalePrice: 320, stockQty: 9 },
        { id: 'var-vase-eme-22', sku: 'EBH-DEC-104-EME-22', attributes: { 'Glaze Finish': 'Atlas Emerald', Height: '22 cm' }, regularPrice: 340, salePrice: null, wholesalePrice: 230, stockQty: 11 },
        { id: 'var-vase-eme-32', sku: 'EBH-DEC-104-EME-32', attributes: { 'Glaze Finish': 'Atlas Emerald', Height: '32 cm' }, regularPrice: 480, salePrice: null, wholesalePrice: 320, stockQty: 7 },
        { id: 'var-vase-raw-22', sku: 'EBH-DEC-104-RAW-22', attributes: { 'Glaze Finish': 'Raw Clay', Height: '22 cm' }, regularPrice: 340, salePrice: null, wholesalePrice: 230, stockQty: 10 },
        { id: 'var-vase-raw-32', sku: 'EBH-DEC-104-RAW-32', attributes: { 'Glaze Finish': 'Raw Clay', Height: '32 cm' }, regularPrice: 480, salePrice: null, wholesalePrice: 320, stockQty: 6 },
      ],
    },
    {
      id: 'prod-sport-kit',
      title: 'Atlas Performance Sport Kit',
      slug: 'atlas-performance-sport-kit',
      sku: 'EBH-SPT-105',
      shortDescription: 'Moisture-wicking 2-piece athletic training set engineered for breathable comfort.',
      longDescription: '<p>Four-way stretch technical knit with flatlock anti-chafe seams and quick-dry finish.</p>',
      regularPrice: 490,
      salePrice: 420,
      wholesalePrice: 310,
      featuredImage: '/images/product_sport_kit_1796848902198.jpg',
      galleryImages: ['/images/product_sport_kit_1796848902198.jpg'],
      tags: ['sport', 'activewear', 'fitness', 'sale'],
      weightKg: 0.5,
      dimensions: 'Apparel',
      featured: false,
      categoryIds: ['cat-fashion', 'cat-apparel'],
      attributes: [
        {
          id: 'attr-spt-color',
          name: 'Color',
          values: ['Midnight Indigo', 'Mineral Sage'],
          displayType: AttributeDisplayType.color,
          swatches: { 'Midnight Indigo': '#1E293B', 'Mineral Sage': '#7A8F7C' },
        },
        {
          id: 'attr-spt-size',
          name: 'Size',
          values: ['S', 'M', 'L', 'XL'],
          displayType: AttributeDisplayType.size,
        },
      ],
      variations: [
        { id: 'var-spt-ind-s', sku: 'EBH-SPT-105-IND-S', attributes: { Color: 'Midnight Indigo', Size: 'S' }, regularPrice: 490, salePrice: 420, wholesalePrice: 310, stockQty: 10 },
        { id: 'var-spt-ind-m', sku: 'EBH-SPT-105-IND-M', attributes: { Color: 'Midnight Indigo', Size: 'M' }, regularPrice: 490, salePrice: 420, wholesalePrice: 310, stockQty: 15 },
        { id: 'var-spt-ind-l', sku: 'EBH-SPT-105-IND-L', attributes: { Color: 'Midnight Indigo', Size: 'L' }, regularPrice: 490, salePrice: 420, wholesalePrice: 310, stockQty: 12 },
        { id: 'var-spt-ind-xl', sku: 'EBH-SPT-105-IND-XL', attributes: { Color: 'Midnight Indigo', Size: 'XL' }, regularPrice: 490, salePrice: 420, wholesalePrice: 310, stockQty: 8 },
        { id: 'var-spt-sag-s', sku: 'EBH-SPT-105-SAG-S', attributes: { Color: 'Mineral Sage', Size: 'S' }, regularPrice: 490, salePrice: 420, wholesalePrice: 310, stockQty: 9 },
        { id: 'var-spt-sag-m', sku: 'EBH-SPT-105-SAG-M', attributes: { Color: 'Mineral Sage', Size: 'M' }, regularPrice: 490, salePrice: 420, wholesalePrice: 310, stockQty: 14 },
        { id: 'var-spt-sag-l', sku: 'EBH-SPT-105-SAG-L', attributes: { Color: 'Mineral Sage', Size: 'L' }, regularPrice: 490, salePrice: 420, wholesalePrice: 310, stockQty: 10 },
        { id: 'var-spt-sag-xl', sku: 'EBH-SPT-105-SAG-XL', attributes: { Color: 'Mineral Sage', Size: 'XL' }, regularPrice: 490, salePrice: 420, wholesalePrice: 310, stockQty: 6 },
      ],
    },
    {
      id: 'prod-wireless-audio',
      title: 'Studio Wireless ANC Headphones',
      slug: 'studio-wireless-anc-headphones',
      sku: 'EBH-TCH-106',
      shortDescription: 'Active noise-cancelling over-ear wireless headphones with 40-hour battery life.',
      longDescription: '<p>Balanced studio acoustic drivers, hybrid ANC, USB-C fast charging, and plush memory foam ear cushions.</p>',
      regularPrice: 950,
      salePrice: 840,
      wholesalePrice: 660,
      featuredImage: '/images/product_wireless_audio_1796848900180.jpg',
      galleryImages: ['/images/product_wireless_audio_1796848900180.jpg'],
      tags: ['audio', 'wireless', 'tech', 'bestseller'],
      weightKg: 0.32,
      dimensions: '19 x 16 x 8 cm',
      featured: true,
      categoryIds: ['cat-tech'],
      attributes: [
        {
          id: 'attr-aud-color',
          name: 'Color',
          values: ['Obsidian', 'Desert Sand', 'Atlas Teal'],
          displayType: AttributeDisplayType.color,
          swatches: { Obsidian: '#18181B', 'Desert Sand': '#D8C3A5', 'Atlas Teal': '#115E59' },
        },
      ],
      variations: [
        { id: 'var-aud-obs', sku: 'EBH-TCH-106-OBS', attributes: { Color: 'Obsidian' }, regularPrice: 950, salePrice: 840, wholesalePrice: 660, stockQty: 16 },
        { id: 'var-aud-snd', sku: 'EBH-TCH-106-SND', attributes: { Color: 'Desert Sand' }, regularPrice: 950, salePrice: 840, wholesalePrice: 660, stockQty: 12 },
        { id: 'var-aud-tel', sku: 'EBH-TCH-106-TEL', attributes: { Color: 'Atlas Teal' }, regularPrice: 950, salePrice: 840, wholesalePrice: 660, stockQty: 9 },
      ],
    },
  ];

  for (const vp of variableProducts) {
    const { categoryIds, attributes, variations, id: _desiredId, ...fields } = vp;
    const totalStock = variations.reduce((sum, v) => sum + v.stockQty, 0);

    const saved = await prisma.product.upsert({
      where: { slug: vp.slug },
      update: {
        title: fields.title,
        shortDescription: fields.shortDescription,
        longDescription: fields.longDescription,
        regularPrice: fields.regularPrice,
        salePrice: fields.salePrice,
        wholesalePrice: fields.wholesalePrice,
        featuredImage: fields.featuredImage,
        galleryImages: fields.galleryImages,
        tags: fields.tags,
        weightKg: fields.weightKg,
        dimensions: fields.dimensions,
        featured: fields.featured,
        productType: ProductType.variable,
        stockQty: totalStock,
        status: 'published',
      },
      create: {
        id: vp.id,
        ...fields,
        productType: ProductType.variable,
        stockQty: totalStock,
        status: 'published',
      },
    });

    await prisma.productCategory.deleteMany({ where: { productId: saved.id } });
    await prisma.productCategory.createMany({
      data: categoryIds.map((categoryId) => ({
        productId: saved.id,
        categoryId: catIdMap.get(categoryId) ?? categoryId,
      })),
      skipDuplicates: true,
    });

    for (const attr of attributes) {
      await prisma.productAttribute.upsert({
        where: { id: attr.id },
        update: {
          name: attr.name,
          values: attr.values,
          displayType: attr.displayType,
          swatches: attr.swatches ?? undefined,
          usedForVariations: true,
        },
        create: {
          id: attr.id,
          productId: saved.id,
          name: attr.name,
          values: attr.values,
          displayType: attr.displayType,
          swatches: attr.swatches ?? undefined,
          usedForVariations: true,
        },
      });
    }

    for (const v of variations) {
      await prisma.productVariation.upsert({
        where: { id: v.id },
        update: {
          sku: v.sku,
          attributes: v.attributes,
          regularPrice: v.regularPrice,
          salePrice: v.salePrice,
          wholesalePrice: v.wholesalePrice,
          stockQty: v.stockQty,
          enabled: true,
        },
        create: {
          id: v.id,
          productId: saved.id,
          sku: v.sku,
          attributes: v.attributes,
          regularPrice: v.regularPrice,
          salePrice: v.salePrice,
          wholesalePrice: v.wholesalePrice,
          stockQty: v.stockQty,
          enabled: true,
        },
      });
    }
  }

  // 4. Storefront Hero Slide, Homepage Blocks & CMS About Page
  await prisma.heroSlide.upsert({
    where: { id: 'slide-hero-1' },
    update: {},
    create: {
      id: 'slide-hero-1',
      title: 'Moroccan Craft & Modern Botanicals',
      subtitle: 'Discover ethically sourced Atlas argan elixirs, handwoven rugs, and artisan fashion — with wholesale B2B pricing and rewards.',
      buttonText: 'Explore Collection',
      buttonLink: '/shop',
      image: '/images/hero_dar_atlas_1796159223270.jpg',
      active: true,
      sortOrder: 1,
    },
  });

  const blocks = [
    {
      id: 'blk-hero',
      type: HomepageBlockType.hero_slider,
      title: 'Hero Showcase',
      subtitle: '',
      active: true,
      sortOrder: 1,
      itemCount: 3,
    },
    {
      id: 'blk-categories',
      type: HomepageBlockType.categories_carousel,
      title: 'Shop by Category',
      subtitle: 'Curated collections crafted across Morocco',
      active: true,
      sortOrder: 2,
      itemCount: 8,
    },
    {
      id: 'blk-featured',
      type: HomepageBlockType.featured_products,
      title: 'Featured Essentials',
      subtitle: 'Our most-loved simple & variable creations',
      active: true,
      sortOrder: 3,
      itemCount: 8,
      displayMode: StorefrontDisplayMode.grid,
      columns: 4,
      ctaLabel: 'Browse All',
      ctaHref: '/shop',
    },
    {
      id: 'blk-growth',
      type: HomepageBlockType.growth_program,
      title: 'Earn with EcoBlueHer',
      subtitle: 'Join our Affiliate Program, 3-Tier Referral Network, and 2nd+ Order Loyalty Cashback.',
      active: true,
      sortOrder: 4,
      itemCount: 3,
    },
  ];

  for (const b of blocks) {
    await prisma.homepageBlock.upsert({
      where: { id: b.id },
      update: {},
      create: b,
    });
  }

  await prisma.cmsPage.upsert({
    where: { slug: 'about' },
    update: {},
    create: {
      id: 'page-about',
      slug: 'about',
      title: 'Craft & Provenance',
      excerpt: 'Rooted in Moroccan heritage, built for modern retail, wholesale B2B, and community rewards.',
      content: '<h2>Our Story</h2><p>EcoBlueHer connects Moroccan artisan cooperatives and botanical studios directly with customers and partners worldwide.</p>',
    },
  });

  // 5. Promo Coupons
  await prisma.coupon.upsert({
    where: { code: 'WELCOME10' },
    update: {},
    create: {
      code: 'WELCOME10',
      type: 'percentage',
      value: 10,
      minOrderAmount: 200,
      active: true,
      expiresAt: new Date('2027-12-31T23:59:59.000Z'),
    },
  });

  console.log('Catalog seed complete: 10 nested categories, 5 simple + 6 variable products (38 SKU variations), CMS & coupons!');
}

main()
  .catch((err) => {
    console.error('Catalog seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
