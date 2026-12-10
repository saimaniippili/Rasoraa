import { Controller, Get, Query } from '@nestjs/common';
import { MenuService } from './menu.service.js';

@Controller()
export class MenuController {
  constructor(private readonly menuService: MenuService) {}

  @Get('menu')
  getMenu() {
    return this.menuService.getMenu();
  }

  @Get('menu/tax-config')
  getTaxConfig() {
    return this.menuService.getTaxConfig();
  }

  @Get('showcase')
  getShowcase(@Query('placement') placement?: 'HERO' | 'GALLERY') {
    return this.menuService.getShowcase(placement);
  }
}
