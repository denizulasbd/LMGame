// (56) Mahalle Hayatı söz havuzu: her söz en çok 45 harf, sıcak ve hafif mizahi Türkçe.
// Tekrar süzgecinden (SpeechFilter) geçer; aynı cümle günde kasabada en çok 2 kez söylenir.

export const MAHALLE_LINES = {
  neigh_porch_tea: {
    gather: [
      'Tabureleri kapın, çay demlendi!',
      'Buyurun komşular, demlik hazır.',
      'İki bardak çay iyi gelir şimdi.',
      'Şöyle kapı önüne oturalım hele.',
      'Güneş tam kapı önüne vuruyor.',
      'Çayın kokusu sokağa taştı valla.',
    ],
    main: [
      'Çay tam kıvamında olmuş, eline sağlık.',
      'İki soluklanınca günün yorgunluğu gitti.',
      'Mahallede kapı önü muhabbeti gibisi yok.',
      'Bir bardak daha doldurayım mı komşu?',
      'Esinti de tatlı, tam oturmalık hava.',
      'Şöyle hep birlikte oturmak ne güzel.',
      'Sıcak çay insana hemen can veriyor.',
      'Sokaktan geçenlere de selam olsun.',
    ],
    close: [
      'Eline sağlık, sohbet de çay da güzeldi.',
      'İyi geldi valla, yarın yine oturalım.',
      'Kalkalım bakalım, bereketli çaydı.',
      'Ağzına sağlık komşu, hoşça kalın.',
      'Güzel dinlendik, haydi kolay gelsin.',
      'Yine demleyelim, kapım hep açık.',
    ],
  },
  neigh_sweep: {
    gather: [
      'Şu kapı önünü bir süpürelim mi?',
      'Süpürgeyi kaptım, haydi başlayalım.',
      'İki elin sesi var, çabuk biter.',
      'Yapraklar birikmiş, bir el atalım.',
      'Sokağımız tertemiz dursun biraz.',
      'Ben şuradan alayım, sen buradan.',
    ],
    main: [
      'İki kişi tutunca hemen parladı yer!',
      'Bak şu köşede toz kalmış, alıvereyim.',
      'Birlikte yapınca iş bile keyifli.',
      'Şu taşlar açılınca ne ferah oldu.',
      'Kırıntıları kenara toplayalım bari.',
      'Süpürdükçe mahalle ne güzel açılıyor.',
      'Oh, mis gibi oldu kapı önümüz!',
      'Yorulmadan bitirdik sayılır valla.',
    ],
    close: [
      'Ellerimize sağlık, pırıl pırıl oldu!',
      'Tertemiz sokak, insanın içi açılıyor.',
      'Yardımın için sağ olasın komşu.',
      'Bakınca insanın yüzü gülüyor valla.',
      'İşte böyle, şimdi çay hak ettik!',
      'Eline sağlık, yine haberleşiriz.',
    ],
  },

  // Kişiliğe göre sahne içi tepkiler (her sahnede uygun yerde kullanılabilir)
  personality: {
    introvert: [
      'Buradan izlemesi de pek huzurlu.',
      'Ses etmeyeyim, izlemek bana yetiyor.',
      'Kenardan bakmak bile içimi ısıttı.',
      'Sakin sakin izliyorum, ne güzel.',
      'Kalabalığa girmeyeyim ama hoş olmuş.',
      'Uzakta dursam da keyfim yerine geldi.',
    ],
    grumpy: [
      'Gürültü etmeyin... ver şunu yardım edeyim.',
      'İşim gücüm vardı ama neyse, tutayım.',
      'Söyleniyorum ama elim boş durmuyor.',
      'Off, yine mi iş çıktı... neyse halledelim.',
      'Çok da uzatmayın, bitirelim hemen.',
      'Eh, fena olmadı hani, hakkını yemeyeyim.',
    ],
    socialButterfly: [
      'Hey komşular, buraya gelin, kaçırmayın!',
      'Herkes toplansın, neşemiz bol olsun!',
      'Ne güzel denk geldik, herkes burada!',
      'Çağırın ötekileri de, hep birlikte!',
      'Böyle toplanınca mahalle şenleniyor!',
      'Gülüşümüz sokağa taştı, harika!',
    ],
    glutton: [
      'İkram varsa ben buradan ayrılmam!',
      'Bir lokma daha kaldı mı acaba?',
      'Kokusunu ta köşeden aldım, geldim!',
      'Sohbet güzel de sıcak bir şey yok mu?',
      'Ekmek ya da çay kokusu aldıysam tamam!',
      'Karnım şenlendi, muhabbet de şenlendi!',
    ],
    child: [
      'Vay canına, bunu nasıl yapıyorsunuz?',
      'Ben de bakabilir miyim, ne oluyor?',
      'Çok eğlenceli! Bir daha yapalım mı?',
      'Neden öyle oldu, anlatsana!',
      'Yaşasın, ben de yardım edeyim!',
      'Aaa, çok komik oldu bu!',
    ],
    lowMoodRecover: [
      'İyi ki katıldım, biraz toparlandım.',
      'Tadım yoktu ama yüzüm güldü valla.',
      'Yalnız kalmamak gerçekten iyi geldi.',
      'İçim açıldı biraz, sağ olun komşular.',
    ],
  },
};

export const MAHALLE_JOURNAL = {
  neigh_porch_tea: (a, b) => `${a} ile ${b} kapı önünde çay demleyip komşularla sohbet etti.`,
  neigh_sweep: (a, b) => `${a} ve ${b} el birliğiyle kapı önünü süpürüp pırıl pırıl yaptı.`,
};
